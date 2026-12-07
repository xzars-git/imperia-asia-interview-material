package main

import (
	"testing"
	"time"
)

func TestValidateLead(t *testing.T) {
	ok := Lead{FullName: " Sara ", WhatsApp: "+971 50-123-4567", Emirate: "Dubai", Business: "Other"}
	if msg := validateLead(&ok); msg != "" || ok.WhatsApp != "+971501234567" || ok.FullName != "Sara" {
		t.Fatalf("valid lead rejected: %q %+v", msg, ok)
	}
	bad := []Lead{
		{FullName: "S", WhatsApp: "+971501234567", Emirate: "Dubai", Business: "Other"},
		{FullName: "Sara", WhatsApp: "abc", Emirate: "Dubai", Business: "Other"},
		{FullName: "Sara", WhatsApp: "+971501234567", Emirate: "Paris", Business: "Other"},
		{FullName: "Sara", WhatsApp: "+971501234567", Emirate: "Dubai", Business: "Bank"},
	}
	for _, l := range bad {
		if validateLead(&l) == "" {
			t.Errorf("invalid lead accepted: %+v", l)
		}
	}
}

func TestProject(t *testing.T) {
	if project([]int{10}, 1) != nil {
		t.Error("1 week should give no projection")
	}
	if v := project([]int{10, 20, 30, 40}, 1.8); v == nil || *v != 45 {
		t.Errorf("want 45 (avg 25 × 1.8), got %v", v)
	}
}

func TestWeekly(t *testing.T) {
	now := time.Date(2026, 12, 29, 12, 0, 0, 0, time.UTC)
	at := func(daysAgo int) string { return newSK(now.AddDate(0, 0, -daysAgo)) }
	stamps := []string{at(1), at(2), at(9), at(20), at(40)}
	// data since 25 days ago: the oldest week (28–21 days ago) is skipped
	got := weekly(stamps, now.AddDate(0, 0, -25), now)
	if len(got) != 3 || got[0] != 1 || got[1] != 1 || got[2] != 2 {
		t.Errorf("got %v, want [1 1 2]", got)
	}
}

func TestSessionToken(t *testing.T) {
	sessionKey = []byte("k")
	tok := sign(time.Now().Add(time.Hour).Unix())
	if !validToken(tok) {
		t.Error("fresh token rejected")
	}
	if validToken(sign(time.Now().Add(-time.Hour).Unix())) || validToken(tok+"0") || validToken("x") {
		t.Error("expired or tampered token accepted")
	}
}

func TestMergeProducts(t *testing.T) {
	saved := []Product{{SKU: "JDD-4", Price: 2500, Active: true, SortOrder: 1}, {SKU: "JDD-24", Active: false, SortOrder: 3}}
	got := mergeProducts(catalog, saved, true)
	if len(got) != 2 || got[0].SKU != "JDD-4" || got[0].Price != 2500 || got[1].SKU != "JDD-12" {
		t.Fatalf("edit must override its SKU, keep the others, and hide inactive: %+v", got)
	}
	if len(catalog) != 3 {
		t.Fatal("catalog was mutated")
	}
}