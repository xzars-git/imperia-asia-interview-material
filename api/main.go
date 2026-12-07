// Jeffer Dates Drink sales page API: products, reseller leads, click tracking, admin dashboard.
// Runs on AWS Lambda (Function URL) when AWS_LAMBDA_FUNCTION_NAME is set, otherwise as a local
// HTTP server that also serves the React build from ./dist. Data lives in one DynamoDB table
// (TABLE_NAME, keys pk/sk as strings).
package main

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/aws/aws-lambda-go/lambda"
	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/feature/dynamodb/attributevalue"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb/types"
	"github.com/awslabs/aws-lambda-go-api-proxy/httpadapter"
)

//go:embed all:dist
var dist embed.FS

const tsLayout = "2006-01-02T15:04:05.000Z" // fixed width, so sort keys order correctly as strings

var (
	ddb        *dynamodb.Client
	table      = envOr("TABLE_NAME", "jeffer")
	adminPass  = os.Getenv("ADMIN_PASSWORD")
	onLambda   = os.Getenv("AWS_LAMBDA_FUNCTION_NAME") != ""
	sessionKey []byte
	phoneRe    = regexp.MustCompile(`^\+?[0-9]{8,15}$`)
	emirates   = set("Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Ras Al Khaimah", "Fujairah", "Umm Al Quwain")
	bizTypes   = set("Grocery / supermarket", "Café / restaurant", "Online / home seller", "Other")
	events     = set("page_view", "wa_click", "lead_submit")
	statuses   = set("NEW", "CONTACTED", "WON", "LOST")
)

// ponytail: packs live in code; move to the table when the product editor is built.
var catalog = []Product{
	{"JDD-4", "Try it", 4, 2900, nil, nil, []string{"4 × 350 ml", "Delivery in Dubai"}},
	{"JDD-12", "Iftar Family Box", 12, 7900, ptr(9600), ptr("Best for Ramadan"), []string{"12 × 350 ml", "Free delivery in Dubai", "Great for gifting"}},
	{"JDD-24", "Office Pack", 24, 14900, nil, nil, []string{"24 × 350 ml", "Free UAE delivery"}},
}

func ptr[T any](v T) *T { return &v }

func set(v ...string) map[string]bool {
	m := map[string]bool{}
	for _, s := range v {
		m[s] = true
	}
	return m
}

func main() {
	cfg, err := config.LoadDefaultConfig(context.Background())
	if err != nil {
		log.Fatal(err)
	}
	ddb = dynamodb.NewFromConfig(cfg, func(o *dynamodb.Options) {
		if ep := os.Getenv("DYNAMO_ENDPOINT"); ep != "" { // DynamoDB Local for development
			o.BaseEndpoint = aws.String(ep)
		}
	})
	if adminPass == "" {
		log.Println("ADMIN_PASSWORD not set: admin login is disabled")
	}
	k := sha256.Sum256([]byte("jeffer-session:" + adminPass))
	sessionKey = k[:]

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/products", products)
	mux.HandleFunc("POST /api/leads", limit(createLead))
	mux.HandleFunc("POST /api/events", limit(createEvent))
	mux.HandleFunc("POST /api/admin/login", limit(login))
	mux.HandleFunc("GET /api/admin/dashboard", admin(dashboard))
	mux.HandleFunc("GET /api/admin/leads", admin(listLeads))
	mux.HandleFunc("PATCH /api/admin/leads/{id}", admin(updateLead))

	if onLambda { // CloudFront serves the frontend from S3; Lambda only answers /api/*
		lambda.Start(httpadapter.NewV2(mux).ProxyWithContext)
		return
	}
	site, _ := fs.Sub(dist, "dist")
	files := http.FileServerFS(site)
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if _, err := fs.Stat(site, strings.TrimPrefix(r.URL.Path, "/")); err != nil || r.URL.Path == "/" {
			r.URL.Path = "/" // SPA fallback: /admin and unknown paths get index.html
		}
		files.ServeHTTP(w, r)
	})
	addr := ":" + envOr("PORT", "8080")
	log.Println("listening on", addr)
	log.Fatal(http.ListenAndServe(addr, mux))
}

func envOr(k, d string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return d
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}

func fail(w http.ResponseWriter, code int, msg string) { writeJSON(w, code, map[string]string{"error": msg}) }

func readJSON(r *http.Request, v any) error {
	return json.NewDecoder(http.MaxBytesReader(nil, r.Body, 8<<10)).Decode(v)
}

func cut(s string) string {
	if len(s) > 64 {
		return s[:64]
	}
	return s
}

// newSK: timestamp plus random suffix, unique and time-ordered.
func newSK(t time.Time) string {
	b := make([]byte, 3)
	rand.Read(b)
	return t.UTC().Format(tsLayout) + "_" + hex.EncodeToString(b)
}

// ---- rate limit: 30 requests per minute per IP on public POSTs ----
// ponytail: per Lambda instance and X-Forwarded-For can be spoofed; add AWS WAF rate rules if abused.
var (
	hitsMu sync.Mutex
	hits   = map[string]int{}
	window = time.Now().Unix() / 60
)

func clientIP(r *http.Request) string {
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		return strings.TrimSpace(strings.Split(xff, ",")[0])
	}
	ip, _, _ := net.SplitHostPort(r.RemoteAddr)
	return ip
}

func limit(h http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ip := clientIP(r)
		hitsMu.Lock()
		if now := time.Now().Unix() / 60; now != window {
			window, hits = now, map[string]int{}
		}
		hits[ip]++
		over := hits[ip] > 30
		hitsMu.Unlock()
		if over {
			fail(w, 429, "too many requests")
			return
		}
		h(w, r)
	}
}

// ---- public ----

type Product struct {
	SKU       string   `json:"sku"`
	Name      string   `json:"name"`
	Bottles   int      `json:"bottle_count"`
	Price     int      `json:"price_fils"`
	CompareAt *int     `json:"compare_at_fils"`
	Badge     *string  `json:"badge"`
	Perks     []string `json:"perks"`
}

func products(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "public, max-age=60")
	writeJSON(w, 200, catalog)
}

type Lead struct {
	ID          string `json:"id" dynamodbav:"sk"`
	FullName    string `json:"full_name" dynamodbav:"full_name"`
	WhatsApp    string `json:"whatsapp" dynamodbav:"whatsapp"`
	Emirate     string `json:"emirate" dynamodbav:"emirate"`
	Business    string `json:"business_type" dynamodbav:"business_type"`
	Status      string `json:"status" dynamodbav:"status"`
	Notes       string `json:"notes" dynamodbav:"notes"`
	UTMSource   string `json:"utm_source" dynamodbav:"utm_source"`
	UTMCampaign string `json:"utm_campaign" dynamodbav:"utm_campaign"`
	CreatedAt   string `json:"created_at" dynamodbav:"-"`
}

func validateLead(l *Lead) string {
	l.FullName = strings.TrimSpace(l.FullName)
	l.WhatsApp = strings.NewReplacer(" ", "", "-", "").Replace(l.WhatsApp)
	switch {
	case len(l.FullName) < 2 || len(l.FullName) > 100:
		return "Please enter your full name."
	case !phoneRe.MatchString(l.WhatsApp):
		return "Please enter a valid WhatsApp number, e.g. +971501234567."
	case !emirates[l.Emirate]:
		return "Please choose an emirate."
	case !bizTypes[l.Business]:
		return "Please choose a business type."
	}
	return ""
}

func put(ctx context.Context, pk string, v any) error {
	item, err := attributevalue.MarshalMap(v)
	if err != nil {
		return err
	}
	item["pk"] = &types.AttributeValueMemberS{Value: pk}
	_, err = ddb.PutItem(ctx, &dynamodb.PutItemInput{TableName: &table, Item: item})
	return err
}

func createLead(w http.ResponseWriter, r *http.Request) {
	var l Lead
	if readJSON(r, &l) != nil {
		fail(w, 400, "invalid JSON")
		return
	}
	if msg := validateLead(&l); msg != "" {
		fail(w, 400, msg)
		return
	}
	l.ID, l.Status, l.Notes = newSK(time.Now()), "NEW", ""
	l.UTMSource, l.UTMCampaign = cut(l.UTMSource), cut(l.UTMCampaign)
	if err := put(r.Context(), "LEAD", l); err != nil {
		log.Println("put lead:", err)
		fail(w, 500, "could not save, please try again")
		return
	}
	writeJSON(w, 201, map[string]bool{"ok": true})
}

type Event struct {
	SK          string `dynamodbav:"sk"`
	SessionID   string `dynamodbav:"session_id"`
	Event       string `dynamodbav:"event"`
	CtaID       string `dynamodbav:"cta_id"`
	UTMSource   string `dynamodbav:"utm_source"`
	UTMCampaign string `dynamodbav:"utm_campaign"`
}

func createEvent(w http.ResponseWriter, r *http.Request) {
	var e struct{ SessionID, Event, CtaID, UTMSource, UTMCampaign string }
	if readJSON(r, &e) != nil || !events[e.Event] {
		fail(w, 400, "invalid event")
		return
	}
	err := put(r.Context(), "EVENT", Event{newSK(time.Now()), cut(e.SessionID), e.Event, cut(e.CtaID), cut(e.UTMSource), cut(e.UTMCampaign)})
	if err != nil {
		log.Println("put event:", err)
	}
	w.WriteHeader(204)
}

// query returns all items of one partition with sk >= from, newest first when desc.
func query[T any](ctx context.Context, pk, from string, desc bool, max int) ([]T, error) {
	var out []T
	in := &dynamodb.QueryInput{
		TableName:                 &table,
		KeyConditionExpression:    aws.String("pk = :p AND sk >= :f"),
		ExpressionAttributeValues: map[string]types.AttributeValue{":p": &types.AttributeValueMemberS{Value: pk}, ":f": &types.AttributeValueMemberS{Value: from}},
		ScanIndexForward:          aws.Bool(!desc),
	}
	for p := dynamodb.NewQueryPaginator(ddb, in); p.HasMorePages() && (max == 0 || len(out) < max); {
		page, err := p.NextPage(ctx)
		if err != nil {
			return nil, err
		}
		var items []T
		if err := attributevalue.UnmarshalListOfMaps(page.Items, &items); err != nil {
			return nil, err
		}
		out = append(out, items...)
	}
	if max > 0 && len(out) > max {
		out = out[:max]
	}
	return out, nil
}

// ---- admin: stateless signed session cookie, so it survives Lambda cold starts ----

func sign(exp int64) string {
	m := hmac.New(sha256.New, sessionKey)
	m.Write([]byte(strconv.FormatInt(exp, 10)))
	return strconv.FormatInt(exp, 10) + "." + hex.EncodeToString(m.Sum(nil))
}

func validToken(tok string) bool {
	exp, _, ok := strings.Cut(tok, ".")
	n, err := strconv.ParseInt(exp, 10, 64)
	return ok && err == nil && time.Now().Unix() < n && hmac.Equal([]byte(sign(n)), []byte(tok))
}

func login(w http.ResponseWriter, r *http.Request) {
	var body struct{ Password string }
	readJSON(r, &body)
	if adminPass == "" || subtle.ConstantTimeCompare([]byte(body.Password), []byte(adminPass)) != 1 {
		fail(w, 401, "wrong password")
		return
	}
	http.SetCookie(w, &http.Cookie{Name: "admin", Value: sign(time.Now().Add(12 * time.Hour).Unix()), Path: "/api/admin",
		HttpOnly: true, SameSite: http.SameSiteStrictMode, Secure: onLambda || r.TLS != nil, MaxAge: 12 * 3600})
	writeJSON(w, 200, map[string]bool{"ok": true})
}

func admin(h http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if c, err := r.Cookie("admin"); err == nil && validToken(c.Value) {
			w.Header().Set("Cache-Control", "no-store")
			h(w, r)
			return
		}
		fail(w, 401, "login required")
	}
}

type SourceRow struct {
	Source string `json:"source"`
	Visits int    `json:"visits"`
	Clicks int    `json:"wa_clicks"`
	Leads  int    `json:"leads"`
}

func dashboard(w http.ResponseWriter, r *http.Request) {
	days, _ := strconv.Atoi(r.URL.Query().Get("days"))
	if days < 1 || days > 365 {
		days = 7
	}
	factor, err := strconv.ParseFloat(r.URL.Query().Get("factor"), 64)
	if err != nil || factor <= 0 || factor > 5 {
		factor = 1
	}
	now := time.Now().UTC()
	since := now.AddDate(0, 0, -max(days, 28)).Format(tsLayout) // 28 days also feeds the projection
	cutoff := now.AddDate(0, 0, -days).Format(tsLayout)

	evs, err1 := query[Event](r.Context(), "EVENT", since, false, 0)
	leads, err2 := query[Lead](r.Context(), "LEAD", since, false, 0)
	if err := errors.Join(err1, err2); err != nil {
		log.Println("dashboard:", err)
		fail(w, 500, "db error")
		return
	}

	rows := map[string]*SourceRow{}
	row := func(src string) *SourceRow {
		if src == "" {
			src = "direct"
		}
		if rows[src] == nil {
			rows[src] = &SourceRow{Source: src}
		}
		return rows[src]
	}
	var visits, clicks, nLeads int
	var clickTimes, leadTimes []string
	for _, e := range evs {
		if e.Event == "wa_click" {
			clickTimes = append(clickTimes, e.SK)
		}
		if e.SK < cutoff {
			continue
		}
		switch e.Event {
		case "page_view":
			visits++
			row(e.UTMSource).Visits++
		case "wa_click":
			clicks++
			row(e.UTMSource).Clicks++
		}
	}
	for _, l := range leads {
		leadTimes = append(leadTimes, l.ID)
		if l.ID >= cutoff {
			nLeads++
			row(l.UTMSource).Leads++
		}
	}
	bySource := []SourceRow{}
	for _, s := range rows {
		bySource = append(bySource, *s)
	}
	ctr := 0.0
	if visits > 0 {
		ctr = float64(clicks) / float64(visits)
	}
	first := firstSeen(r.Context())
	writeJSON(w, 200, map[string]any{
		"days": days, "visits": visits, "wa_clicks": clicks, "click_rate": ctr, "leads": nLeads, "by_source": bySource,
		"projection": map[string]any{"factor": factor,
			"wa_clicks": project(weekly(clickTimes, first, now), factor),
			"leads":     project(weekly(leadTimes, first, now), factor)},
	})
}

// firstSeen is the oldest event's time: weeks before it are "no data", not "zero".
func firstSeen(ctx context.Context) time.Time {
	out, err := ddb.Query(ctx, &dynamodb.QueryInput{
		TableName: &table, Limit: aws.Int32(1), ScanIndexForward: aws.Bool(true),
		KeyConditionExpression:    aws.String("pk = :p"),
		ExpressionAttributeValues: map[string]types.AttributeValue{":p": &types.AttributeValueMemberS{Value: "EVENT"}},
	})
	if err != nil || len(out.Items) == 0 {
		return time.Now()
	}
	var e Event
	attributevalue.UnmarshalMap(out.Items[0], &e)
	t, _ := time.Parse(tsLayout, e.SK[:len(tsLayout)])
	return t
}

// weekly counts timestamps (sort keys) per full week for the last 4 weeks, oldest first,
// skipping weeks that started before data collection began.
func weekly(stamps []string, first, now time.Time) []int {
	var out []int
	for i := 4; i >= 1; i-- {
		a, b := now.AddDate(0, 0, -7*i), now.AddDate(0, 0, -7*(i-1))
		if a.Before(first) {
			continue
		}
		from, to, n := a.Format(tsLayout), b.Format(tsLayout), 0
		for _, s := range stamps {
			if s >= from && s < to {
				n++
			}
		}
		out = append(out, n)
	}
	return out
}

// project: next week = average of the given weeks × seasonal factor; nil when fewer than 2 weeks.
func project(weeks []int, factor float64) *int {
	if len(weeks) < 2 {
		return nil
	}
	sum := 0
	for _, n := range weeks {
		sum += n
	}
	v := int(float64(sum)/float64(len(weeks))*factor + 0.5)
	return &v
}

func listLeads(w http.ResponseWriter, r *http.Request) {
	leads, err := query[Lead](r.Context(), "LEAD", "0", true, 500) // "0" sorts before every timestamp; DynamoDB rejects ""
	if err != nil {
		log.Println("list leads:", err)
		fail(w, 500, "db error")
		return
	}
	for i := range leads {
		leads[i].CreatedAt = leads[i].ID[:10]
	}
	if leads == nil {
		leads = []Lead{}
	}
	writeJSON(w, 200, leads)
}

func updateLead(w http.ResponseWriter, r *http.Request) {
	var body struct{ Status, Notes string }
	if readJSON(r, &body) != nil || !statuses[body.Status] || len(body.Notes) > 1000 {
		fail(w, 400, "invalid status or notes")
		return
	}
	_, err := ddb.UpdateItem(r.Context(), &dynamodb.UpdateItemInput{
		TableName: &table,
		Key: map[string]types.AttributeValue{
			"pk": &types.AttributeValueMemberS{Value: "LEAD"}, "sk": &types.AttributeValueMemberS{Value: r.PathValue("id")}},
		UpdateExpression:          aws.String("SET #s = :s, notes = :n"),
		ConditionExpression:       aws.String("attribute_exists(pk)"),
		ExpressionAttributeNames:  map[string]string{"#s": "status"},
		ExpressionAttributeValues: map[string]types.AttributeValue{":s": &types.AttributeValueMemberS{Value: body.Status}, ":n": &types.AttributeValueMemberS{Value: body.Notes}},
	})
	var missing *types.ConditionalCheckFailedException
	if errors.As(err, &missing) {
		fail(w, 404, "lead not found")
		return
	}
	if err != nil {
		log.Println("update lead:", err)
		fail(w, 500, "db error")
		return
	}
	writeJSON(w, 200, map[string]bool{"ok": true})
}
