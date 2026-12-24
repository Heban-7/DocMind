"""Suggested questions (UI Phase 4): built from table rows and headings, no model call."""

from __future__ import annotations

from src.query.suggest import GENERAL, from_facts, from_headings, suggest_questions


def _row(label: str, column: str, page: int, period: str = "") -> dict:
    return {"row_label": label, "metric": label, "column_label": column, "period_key": period, "page_number": page}


def test_headline_rows_become_questions_latest_period_first_page():
    facts = [
        _row("Revenue (ETB thousands)", "2025", 1),
        _row("Revenue (ETB thousands)", "2024", 1),
        _row("Total assets (ETB thousands)", "2025", 1),
        _row("Cost of sales", "2025", 2),  # not a headline measure
        _row("Revenue", "2025", 2),  # the same measure, later page
        _row("Total revenue", "2025", 4),  # the same measure again
        _row("Profit for the year", "2025", 2),
    ]
    assert from_facts(facts) == [
        "What was revenue in 2025?",
        "What was profit for the year in 2025?",
        "What were total assets in 2025?",
    ]


def test_periods_are_read_from_the_column_or_period_key():
    facts = [_row("Net profit", "FY 2020/21", 3), _row("Total expenditure", "Amount", 5, period="2019/20")]
    assert from_facts(facts) == ["What was net profit in FY 2020/21?", "What was total expenditure in 2019/20?"]


def test_noise_is_skipped():
    facts = [_row("1,234,567", "2025", 1), _row("x", "2025", 1), _row("Revenue 2025 412650", "2025", 1)]
    assert from_facts(facts) == []


def test_headings_fill_the_gap_and_skip_front_matter():
    headings = ["Table of contents", "1. Introduction", "4.1 Overall tax expenditures", "Appendix A: Method", "4.1 Overall tax expenditures"]
    assert from_headings(headings) == ["What does the report say about overall tax expenditures?"]


def test_always_three_questions():
    qs = suggest_questions([_row("Revenue", "2025", 1)], ["Market review"])
    assert qs == ["What was revenue in 2025?", "What does the report say about market review?", GENERAL[0]]
    assert len(suggest_questions([], [])) == 3


def test_acronyms_keep_their_capitals():
    assert from_headings(["VAT on imports"]) == ["What does the report say about VAT on imports?"]
