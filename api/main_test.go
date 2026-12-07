package main

import "testing"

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
	if v := project([]int{10, 20, 30, 40}, 1.8); v == nil || *v == 0 || *v != 45 {
		t.Errorf("want 45 (avg 25 × 1.8), got %v", v)
	}
}
