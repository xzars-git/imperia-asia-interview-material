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
	"slices"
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
	ddb           *dynamodb.Client
	table         = envOr("TABLE_NAME", "jeffer")
	adminPass     = os.Getenv("ADMIN_PASSWORD")
	onLambda      = os.Getenv("AWS_LAMBDA_FUNCTION_NAME") != ""
	sessionKey    []byte
	phoneRe       = regexp.MustCompile(`^\+?[0-9]{8,15}$`)
	emirates      = set("Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Ras Al Khaimah", "Fujairah", "Umm Al Quwain")
	bizTypes      = set("Grocery / supermarket", "Café / restaurant", "Online / home seller", "Other")
	events        = set("page_view", "wa_click", "lead_submit")
	statuses      = set("NEW", "CONTACTED", "WON", "LOST")
	orderStatuses = set("NEW", "CONFIRMED", "DELIVERED", "CANCELLED")
	skuRe         = regexp.MustCompile(`^[A-Za-z0-9-]{2,20}$`)
)

// Default packs, used until an admin saves products to the table.
var catalog = []Product{
	{SKU: "JDD-4", Name: "Try it", Bottles: 4, Price: 2900, Perks: []string{"4 × 350 ml", "Delivery in Dubai"}, Active: true, SortOrder: 1},
	{SKU: "JDD-12", Name: "Iftar Family Box", Bottles: 12, Price: 7900, CompareAt: ptr(9600), Badge: ptr("Best for Ramadan"), Perks: []string{"12 × 350 ml", "Free delivery in Dubai", "Great for gifting"}, Active: true, SortOrder: 2},
	{SKU: "JDD-24", Name: "Office Pack", Bottles: 24, Price: 14900, Perks: []string{"24 × 350 ml", "Free UAE delivery"}, Active: true, SortOrder: 3},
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
	mux.HandleFunc("POST /api/orders", limit(createOrder))
	mux.HandleFunc("GET /api/admin/orders", admin(listOrders))
	mux.HandleFunc("PATCH /api/admin/orders/{id}", admin(updateOrder))
	mux.HandleFunc("GET /api/admin/products", admin(adminProducts))
	mux.HandleFunc("PUT /api/admin/products/{sku}", admin(saveProduct))
	mux.HandleFunc("POST /api/admin/logout", func(w http.ResponseWriter, r *http.Request) {
		http.SetCookie(w, &http.Cookie{Name: "admin", Path: "/api/admin", MaxAge: -1, HttpOnly: true, Secure: onLambda || r.TLS != nil})
		writeJSON(w, 200, map[string]bool{"ok": true})
	})

	if onLambda { // CloudFront serves the frontend from S3; Lambda only answers /api/*
		lambda.Start(httpadapter.NewV2(mux).ProxyWithContext)
		return
	}
	site, _ := fs.Sub(dist, "dist")
	files := http.FileServerFS(site)
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		_, err := fs.Stat(site, strings.TrimPrefix(r.URL.Path, "/"))
		if err != nil && r.URL.Path != "/" && !strings.HasPrefix(r.URL.Path, "/admin") {
			page, _ := fs.ReadFile(site, "index.html") // the app renders its 404 page; the status says so too
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.WriteHeader(http.StatusNotFound)
			w.Write(page)
			return
		}
		if err != nil || r.URL.Path == "/" {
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

func fail(w http.ResponseWriter, code int, msg string) {
	writeJSON(w, code, map[string]string{"error": msg})
}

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
	SKU       string   `json:"sku" dynamodbav:"sk"`
	Name      string   `json:"name" dynamodbav:"name"`
	Bottles   int      `json:"bottle_count" dynamodbav:"bottle_count"`
	Price     int      `json:"price_fils" dynamodbav:"price_fils"`
	CompareAt *int     `json:"compare_at_fils" dynamodbav:"compare_at_fils"`
	Badge     *string  `json:"badge" dynamodbav:"badge"`
	Perks     []string `json:"perks" dynamodbav:"perks"`
	Active    bool     `json:"active" dynamodbav:"active"`
	SortOrder int      `json:"sort_order" dynamodbav:"sort_order"`
}

// loadProducts returns the default packs with any saved edits laid over them (saved rows win by SKU).
func loadProducts(ctx context.Context, onlyActive bool) ([]Product, error) {
	saved, err := query[Product](ctx, "PRODUCT", "0", false, 0)
	if err != nil {
		return nil, err
	}
	return mergeProducts(catalog, saved, onlyActive), nil
}

func mergeProducts(defaults, saved []Product, onlyActive bool) []Product {
	ps := slices.DeleteFunc(slices.Clone(defaults), func(d Product) bool {
		return slices.ContainsFunc(saved, func(s Product) bool { return s.SKU == d.SKU })
	})
	ps = append(ps, saved...)
	slices.SortFunc(ps, func(a, b Product) int { return a.SortOrder - b.SortOrder })
	if onlyActive {
		ps = slices.DeleteFunc(ps, func(p Product) bool { return !p.Active })
	}
	return ps
}

func products(w http.ResponseWriter, r *http.Request) {
	ps, err := loadProducts(r.Context(), true)
	if err != nil {
		log.Println("products:", err)
		ps = catalog // the page must still sell if the table is unreachable
	}
	w.Header().Set("Cache-Control", "public, max-age=30")
	writeJSON(w, 200, ps)
}

func adminProducts(w http.ResponseWriter, r *http.Request) {
	ps, err := loadProducts(r.Context(), false)
	if err != nil {
		fail(w, 500, "db error")
		return
	}
	writeJSON(w, 200, ps)
}

func saveProduct(w http.ResponseWriter, r *http.Request) {
	var p Product
	if readJSON(r, &p) != nil {
		fail(w, 400, "invalid JSON")
		return
	}
	p.SKU, p.Name = r.PathValue("sku"), strings.TrimSpace(p.Name)
	switch {
	case !skuRe.MatchString(p.SKU):
		fail(w, 400, "SKU must be letters, digits and dashes")
	case len(p.Name) < 2 || len(p.Name) > 60:
		fail(w, 400, "Name must be 2–60 characters")
	case p.Price <= 0 || p.Price > 10_000_00 || p.Bottles <= 0 || p.Bottles > 500:
		fail(w, 400, "Price and bottle count must be positive")
	case p.CompareAt != nil && *p.CompareAt <= p.Price:
		fail(w, 400, "Strike-through price must be higher than the price")
	case len(p.Perks) > 6:
		fail(w, 400, "At most 6 perks")
	default:
		if p.Badge != nil && strings.TrimSpace(*p.Badge) == "" {
			p.Badge = nil
		}
		if err := put(r.Context(), "PRODUCT", p); err != nil {
			fail(w, 500, "db error")
			return
		}
		writeJSON(w, 200, p)
	}
}

// ---- orders: saved first, then the customer confirms on WhatsApp ----

type OrderItem struct {
	SKU       string `json:"sku" dynamodbav:"sku"`
	Name      string `json:"name" dynamodbav:"name"`
	Qty       int    `json:"qty" dynamodbav:"qty"`
	UnitPrice int    `json:"unit_price_fils" dynamodbav:"unit_price_fils"`
}

type Order struct {
	ID          string      `json:"id" dynamodbav:"sk"`
	Ref         string      `json:"ref" dynamodbav:"ref"`
	Items       []OrderItem `json:"items" dynamodbav:"items"`
	Total       int         `json:"total_fils" dynamodbav:"total_fils"`
	FullName    string      `json:"full_name" dynamodbav:"full_name"`
	WhatsApp    string      `json:"whatsapp" dynamodbav:"whatsapp"`
	Emirate     string      `json:"emirate" dynamodbav:"emirate"`
	Address     string      `json:"address" dynamodbav:"address"`
	Note        string      `json:"note" dynamodbav:"note"`
	Status      string      `json:"status" dynamodbav:"status"`
	UTMSource   string      `json:"utm_source" dynamodbav:"utm_source"`
	UTMCampaign string      `json:"utm_campaign" dynamodbav:"utm_campaign"`
	CreatedAt   string      `json:"created_at" dynamodbav:"-"`
}

func createOrder(w http.ResponseWriter, r *http.Request) {
	var o Order
	if readJSON(r, &o) != nil {
		fail(w, 400, "invalid JSON")
		return
	}
	o.FullName, o.Address, o.Note = strings.TrimSpace(o.FullName), strings.TrimSpace(o.Address), strings.TrimSpace(o.Note)
	o.WhatsApp = strings.NewReplacer(" ", "", "-", "").Replace(o.WhatsApp)
	ps, err := loadProducts(r.Context(), true)
	if err != nil {
		ps = catalog
	}
	// Rebuild every line from the server's catalogue: the client only chooses SKU and quantity.
	items, total, badItem := []OrderItem{}, 0, len(o.Items) == 0 || len(o.Items) > 10
	for _, it := range o.Items {
		i := slices.IndexFunc(ps, func(p Product) bool { return p.SKU == it.SKU })
		if i < 0 || it.Qty < 1 || it.Qty > 50 {
			badItem = true
			break
		}
		items = append(items, OrderItem{ps[i].SKU, ps[i].Name, it.Qty, ps[i].Price})
		total += ps[i].Price * it.Qty
	}
	switch {
	case badItem:
		fail(w, 400, "Please check your cart: 1–50 of each pack.")
	case len(o.FullName) < 2 || len(o.FullName) > 100:
		fail(w, 400, "Please enter your full name.")
	case !phoneRe.MatchString(o.WhatsApp):
		fail(w, 400, "Please enter a valid WhatsApp number, e.g. +971501234567.")
	case !emirates[o.Emirate]:
		fail(w, 400, "Please choose an emirate.")
	case len(o.Address) < 5 || len(o.Address) > 300 || len(o.Note) > 300:
		fail(w, 400, "Please enter a delivery address (area, building, flat).")
	default:
		o.ID = newSK(time.Now())
		o.Ref = "JD-" + strings.ToUpper(o.ID[len(o.ID)-6:])
		o.Items, o.Total, o.Status = items, total, "NEW"
		o.UTMSource, o.UTMCampaign = cut(o.UTMSource), cut(o.UTMCampaign)
		if err := put(r.Context(), "ORDER", o); err != nil {
			log.Println("put order:", err)
			fail(w, 500, "Could not save your order, please try again or order on WhatsApp.")
			return
		}
		writeJSON(w, 201, map[string]any{"ref": o.Ref, "total_fils": o.Total, "items": o.Items})
	}
}

func listOrders(w http.ResponseWriter, r *http.Request) {
	list, err := query[Order](r.Context(), "ORDER", "0", true, 500)
	if err != nil {
		fail(w, 500, "db error")
		return
	}
	for i := range list {
		list[i].CreatedAt = list[i].ID[:16]
	}
	if list == nil {
		list = []Order{}
	}
	writeJSON(w, 200, list)
}

func updateOrder(w http.ResponseWriter, r *http.Request) {
	var body struct{ Status string }
	if readJSON(r, &body) != nil || !orderStatuses[body.Status] {
		fail(w, 400, "invalid status")
		return
	}
	setStatus(w, r, "ORDER", body.Status, nil)
}

// setStatus updates status (and optionally notes) of an existing item; 404 if it doesn't exist.
func setStatus(w http.ResponseWriter, r *http.Request, pk, status string, notes *string) {
	expr, vals := "SET #s = :s", map[string]types.AttributeValue{":s": &types.AttributeValueMemberS{Value: status}}
	if notes != nil {
		expr += ", notes = :n"
		vals[":n"] = &types.AttributeValueMemberS{Value: *notes}
	}
	_, err := ddb.UpdateItem(r.Context(), &dynamodb.UpdateItemInput{
		TableName: &table,
		Key: map[string]types.AttributeValue{
			"pk": &types.AttributeValueMemberS{Value: pk}, "sk": &types.AttributeValueMemberS{Value: r.PathValue("id")}},
		UpdateExpression: aws.String(expr), ConditionExpression: aws.String("attribute_exists(pk)"),
		ExpressionAttributeNames: map[string]string{"#s": "status"}, ExpressionAttributeValues: vals,
	})
	var missing *types.ConditionalCheckFailedException
	switch {
	case errors.As(err, &missing):
		fail(w, 404, "not found")
	case err != nil:
		log.Println("update status:", err)
		fail(w, 500, "db error")
	default:
		writeJSON(w, 200, map[string]bool{"ok": true})
	}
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
	Source  string `json:"source"`
	Visits  int    `json:"visits"`
	Clicks  int    `json:"wa_clicks"`
	Leads   int    `json:"leads"`
	Orders  int    `json:"orders"`
	Revenue int    `json:"revenue_fils"`
}

type DayRow struct {
	Day     string `json:"day"`
	Visits  int    `json:"visits"`
	Clicks  int    `json:"wa_clicks"`
	Orders  int    `json:"orders"`
	Revenue int    `json:"revenue_fils"`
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
	orders, err3 := query[Order](r.Context(), "ORDER", since, false, 0)
	if err := errors.Join(err1, err2, err3); err != nil {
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
	series := make([]DayRow, days)
	dayIdx := map[string]int{}
	for i := range series {
		d := now.AddDate(0, 0, i-days+1).Format("2006-01-02")
		series[i].Day, dayIdx[d] = d, i
	}
	day := func(sk string) *DayRow {
		if i, ok := dayIdx[sk[:10]]; ok {
			return &series[i]
		}
		return &DayRow{} // outside the window: counted nowhere
	}

	var visits, clicks, nLeads, nOrders, revenue int
	var clickTimes, leadTimes, orderTimes []string
	var orderTotals []int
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
			day(e.SK).Visits++
		case "wa_click":
			clicks++
			row(e.UTMSource).Clicks++
			day(e.SK).Clicks++
		}
	}
	for _, l := range leads {
		leadTimes = append(leadTimes, l.ID)
		if l.ID >= cutoff {
			nLeads++
			row(l.UTMSource).Leads++
		}
	}
	for _, o := range orders {
		if o.Status == "CANCELLED" {
			continue
		}
		orderTimes, orderTotals = append(orderTimes, o.ID), append(orderTotals, o.Total)
		if o.ID >= cutoff {
			nOrders++
			revenue += o.Total
			row(o.UTMSource).Orders++
			row(o.UTMSource).Revenue += o.Total
			d := day(o.ID)
			d.Orders++
			d.Revenue += o.Total
		}
	}
	bySource := []SourceRow{}
	for _, s := range rows {
		bySource = append(bySource, *s)
	}
	slices.SortFunc(bySource, func(a, b SourceRow) int { return b.Revenue*1000 + b.Clicks - (a.Revenue*1000 + a.Clicks) })
	rate := func(a, b int) float64 {
		if b == 0 {
			return 0
		}
		return float64(a) / float64(b)
	}
	aov := 0
	if nOrders > 0 {
		aov = revenue / nOrders
	}
	first := firstSeen(r.Context())
	writeJSON(w, 200, map[string]any{
		"days": days, "visits": visits, "wa_clicks": clicks, "click_rate": rate(clicks, visits), "leads": nLeads,
		"orders": nOrders, "revenue_fils": revenue, "aov_fils": aov, "order_rate": rate(nOrders, visits),
		"by_source": bySource, "series": series,
		"projection": map[string]any{"factor": factor,
			"wa_clicks":    project(weekly(clickTimes, first, now), factor),
			"leads":        project(weekly(leadTimes, first, now), factor),
			"orders":       project(weekly(orderTimes, first, now), factor),
			"revenue_fils": project(weeklySum(orderTimes, orderTotals, first, now), factor)},
	})
}

// weeklySum is weekly() but adds up values instead of counting.
func weeklySum(stamps []string, vals []int, first, now time.Time) []int {
	var out []int
	for i := 4; i >= 1; i-- {
		a, b := now.AddDate(0, 0, -7*i), now.AddDate(0, 0, -7*(i-1))
		if a.Before(first) {
			continue
		}
		from, to, n := a.Format(tsLayout), b.Format(tsLayout), 0
		for j, s := range stamps {
			if s >= from && s < to {
				n += vals[j]
			}
		}
		out = append(out, n)
	}
	return out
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
	setStatus(w, r, "LEAD", body.Status, &body.Notes)
}
