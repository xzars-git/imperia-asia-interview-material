// Jeffer Dates Drink sales page API: products, reseller leads, click tracking, admin dashboard.
// Serves the React build from ./dist (embedded) on the same port.
package main

import (
	"crypto/rand"
	"crypto/subtle"
	"database/sql"
	"embed"
	"encoding/hex"
	"encoding/json"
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

	_ "modernc.org/sqlite"
)

//go:embed all:dist
var dist embed.FS

var (
	db        *sql.DB
	adminPass = os.Getenv("ADMIN_PASSWORD")
	sessions  sync.Map // token -> expiry; ponytail: in-memory, admins log in again after restart
	phoneRe   = regexp.MustCompile(`^\+?[0-9]{8,15}$`)
	emirates  = set("Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Ras Al Khaimah", "Fujairah", "Umm Al Quwain")
	bizTypes  = set("Grocery / supermarket", "Café / restaurant", "Online / home seller", "Other")
	events    = set("page_view", "wa_click", "lead_submit")
	statuses  = set("NEW", "CONTACTED", "WON", "LOST")
)

func set(v ...string) map[string]bool {
	m := map[string]bool{}
	for _, s := range v {
		m[s] = true
	}
	return m
}

const schema = `
CREATE TABLE IF NOT EXISTS products(sku TEXT PRIMARY KEY, name TEXT, bottle_count INT, price_fils INT,
  compare_at_fils INT, badge TEXT, perks TEXT, active INT DEFAULT 1, sort_order INT);
CREATE TABLE IF NOT EXISTS leads(id INTEGER PRIMARY KEY, full_name TEXT, whatsapp TEXT, emirate TEXT,
  business_type TEXT, status TEXT DEFAULT 'NEW', notes TEXT DEFAULT '', utm_source TEXT, utm_campaign TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, session_id TEXT, event TEXT, cta_id TEXT,
  utm_source TEXT, utm_campaign TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS leads_created ON leads(created_at);
CREATE INDEX IF NOT EXISTS events_created ON events(created_at, event);
INSERT OR IGNORE INTO products VALUES
  ('JDD-4','Try it',4,2900,NULL,NULL,'4 × 350 ml|Delivery in Dubai',1,1),
  ('JDD-12','Iftar Family Box',12,7900,9600,'Best for Ramadan','12 × 350 ml|Free delivery in Dubai|Great for gifting',1,2),
  ('JDD-24','Office Pack',24,14900,NULL,NULL,'24 × 350 ml|Free UAE delivery',1,3);`

func main() {
	var err error
	if db, err = sql.Open("sqlite", "file:jeffer.db?_pragma=busy_timeout(5000)"); err != nil {
		log.Fatal(err)
	}
	db.SetMaxOpenConns(1)
	if _, err = db.Exec(schema); err != nil {
		log.Fatal(err)
	}
	if adminPass == "" {
		log.Println("ADMIN_PASSWORD not set: admin login is disabled")
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/products", products)
	mux.HandleFunc("POST /api/leads", limit(createLead))
	mux.HandleFunc("POST /api/events", limit(createEvent))
	mux.HandleFunc("POST /api/admin/login", limit(login))
	mux.HandleFunc("GET /api/admin/dashboard", admin(dashboard))
	mux.HandleFunc("GET /api/admin/leads", admin(listLeads))
	mux.HandleFunc("PATCH /api/admin/leads/{id}", admin(updateLead))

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

// ---- rate limit: 30 requests per minute per IP on public POSTs ----
// ponytail: fixed window in memory, single instance only; use API Gateway throttling when deployed.
var (
	hitsMu sync.Mutex
	hits   = map[string]int{}
	window = time.Now().Unix() / 60
)

func limit(h http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ip, _, _ := net.SplitHostPort(r.RemoteAddr)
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
	rows, err := db.Query(`SELECT sku,name,bottle_count,price_fils,compare_at_fils,badge,perks FROM products WHERE active=1 ORDER BY sort_order`)
	if err != nil {
		fail(w, 500, "db error")
		return
	}
	defer rows.Close()
	out := []Product{}
	for rows.Next() {
		var p Product
		var perks string
		rows.Scan(&p.SKU, &p.Name, &p.Bottles, &p.Price, &p.CompareAt, &p.Badge, &perks)
		p.Perks = strings.Split(perks, "|")
		out = append(out, p)
	}
	w.Header().Set("Cache-Control", "public, max-age=60")
	writeJSON(w, 200, out)
}

type Lead struct {
	ID          int64  `json:"id"`
	FullName    string `json:"full_name"`
	WhatsApp    string `json:"whatsapp"`
	Emirate     string `json:"emirate"`
	Business    string `json:"business_type"`
	Status      string `json:"status"`
	Notes       string `json:"notes"`
	UTMSource   string `json:"utm_source"`
	UTMCampaign string `json:"utm_campaign"`
	CreatedAt   string `json:"created_at"`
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
	_, err := db.Exec(`INSERT INTO leads(full_name,whatsapp,emirate,business_type,utm_source,utm_campaign) VALUES(?,?,?,?,?,?)`,
		l.FullName, l.WhatsApp, l.Emirate, l.Business, cut(l.UTMSource), cut(l.UTMCampaign))
	if err != nil {
		fail(w, 500, "db error")
		return
	}
	writeJSON(w, 201, map[string]bool{"ok": true})
}

func cut(s string) string {
	if len(s) > 64 {
		return s[:64]
	}
	return s
}

func createEvent(w http.ResponseWriter, r *http.Request) {
	var e struct{ SessionID, Event, CtaID, UTMSource, UTMCampaign string }
	if readJSON(r, &e) != nil || !events[e.Event] {
		fail(w, 400, "invalid event")
		return
	}
	db.Exec(`INSERT INTO events(session_id,event,cta_id,utm_source,utm_campaign) VALUES(?,?,?,?,?)`,
		cut(e.SessionID), e.Event, cut(e.CtaID), cut(e.UTMSource), cut(e.UTMCampaign))
	w.WriteHeader(204)
}

// ---- admin ----

func login(w http.ResponseWriter, r *http.Request) {
	var body struct{ Password string }
	readJSON(r, &body)
	if adminPass == "" || subtle.ConstantTimeCompare([]byte(body.Password), []byte(adminPass)) != 1 {
		fail(w, 401, "wrong password")
		return
	}
	b := make([]byte, 32)
	rand.Read(b)
	token := hex.EncodeToString(b)
	sessions.Store(token, time.Now().Add(12*time.Hour))
	http.SetCookie(w, &http.Cookie{Name: "admin", Value: token, Path: "/api/admin", HttpOnly: true,
		SameSite: http.SameSiteStrictMode, Secure: r.TLS != nil, MaxAge: 12 * 3600})
	writeJSON(w, 200, map[string]bool{"ok": true})
}

func admin(h http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		c, err := r.Cookie("admin")
		if err == nil {
			if exp, ok := sessions.Load(c.Value); ok && time.Now().Before(exp.(time.Time)) {
				h(w, r)
				return
			}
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
	since := time.Now().UTC().AddDate(0, 0, -days).Format("2006-01-02 15:04:05")

	bySource := []SourceRow{}
	rows, err := db.Query(`
	  SELECT src, SUM(v), SUM(c), SUM(l) FROM (
	    SELECT COALESCE(NULLIF(utm_source,''),'direct') src, event='page_view' v, event='wa_click' c, 0 l FROM events WHERE created_at>=?
	    UNION ALL
	    SELECT COALESCE(NULLIF(utm_source,''),'direct'), 0, 0, 1 FROM leads WHERE created_at>=?)
	  GROUP BY src ORDER BY SUM(c)+SUM(l) DESC`, since, since)
	if err != nil {
		fail(w, 500, "db error")
		return
	}
	var visits, clicks, leads int
	for rows.Next() {
		var s SourceRow
		rows.Scan(&s.Source, &s.Visits, &s.Clicks, &s.Leads)
		visits, clicks, leads = visits+s.Visits, clicks+s.Clicks, leads+s.Leads
		bySource = append(bySource, s)
	}
	rows.Close()

	ctr := 0.0
	if visits > 0 {
		ctr = float64(clicks) / float64(visits)
	}
	writeJSON(w, 200, map[string]any{
		"days": days, "visits": visits, "wa_clicks": clicks, "click_rate": ctr, "leads": leads,
		"by_source":  bySource,
		"projection": map[string]any{"factor": factor, "wa_clicks": project(weekly("events WHERE event='wa_click'"), factor), "leads": project(weekly("leads WHERE 1=1"), factor)},
	})
}

// weekly returns counts for the last 4 full weeks, oldest first, or fewer if data is younger.
func weekly(from string) []int {
	var first sql.NullString
	db.QueryRow(`SELECT MIN(created_at) FROM ` + from).Scan(&first)
	if !first.Valid {
		return nil
	}
	start, _ := time.Parse("2006-01-02 15:04:05", first.String)
	now := time.Now().UTC()
	var out []int
	for i := 4; i >= 1; i-- {
		a, b := now.AddDate(0, 0, -7*i), now.AddDate(0, 0, -7*(i-1))
		if b.Before(start) || b.Sub(start) < 7*24*time.Hour {
			continue // week not fully covered by data
		}
		var n int
		db.QueryRow(`SELECT COUNT(*) FROM `+from+` AND created_at>=? AND created_at<?`, a.Format("2006-01-02 15:04:05"), b.Format("2006-01-02 15:04:05")).Scan(&n)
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
	rows, err := db.Query(`SELECT id,full_name,whatsapp,emirate,business_type,status,notes,COALESCE(utm_source,''),COALESCE(utm_campaign,''),created_at FROM leads ORDER BY id DESC LIMIT 500`)
	if err != nil {
		fail(w, 500, "db error")
		return
	}
	defer rows.Close()
	out := []Lead{}
	for rows.Next() {
		var l Lead
		rows.Scan(&l.ID, &l.FullName, &l.WhatsApp, &l.Emirate, &l.Business, &l.Status, &l.Notes, &l.UTMSource, &l.UTMCampaign, &l.CreatedAt)
		out = append(out, l)
	}
	writeJSON(w, 200, out)
}

func updateLead(w http.ResponseWriter, r *http.Request) {
	var body struct{ Status, Notes string }
	if readJSON(r, &body) != nil || !statuses[body.Status] || len(body.Notes) > 1000 {
		fail(w, 400, "invalid status or notes")
		return
	}
	res, err := db.Exec(`UPDATE leads SET status=?, notes=? WHERE id=?`, body.Status, body.Notes, r.PathValue("id"))
	if n, _ := res.RowsAffected(); err != nil || n == 0 {
		fail(w, 404, "lead not found")
		return
	}
	writeJSON(w, 200, map[string]bool{"ok": true})
}
