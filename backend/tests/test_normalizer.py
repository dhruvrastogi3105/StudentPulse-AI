import pytest
from app.analytics.normalizer import (
    normalize_score,
    normalize_letter_grade,
    normalize_gpa,
)

def test_normalize_score_standard():
    assert normalize_score(88.0, 100.0) == 88.0
    assert normalize_score(18.0, 20.0) == 90.0
    assert normalize_score(45.0, 50.0) == 90.0
    assert normalize_score(0.0, 100.0) == 0.0

def test_normalize_score_clamping():
    # Bonus points clamped to 100
    assert normalize_score(105.0, 100.0) == 100.0

def test_normalize_score_invalid_inputs():
    with pytest.raises(ValueError, match="Maximum score must be strictly greater than 0"):
        normalize_score(50.0, 0.0)

    with pytest.raises(ValueError, match="Raw score cannot be negative"):
        normalize_score(-5.0, 100.0)

def test_normalize_letter_grade():
    assert normalize_letter_grade("A") == 94.0
    assert normalize_letter_grade("a+") == 98.0
    assert normalize_letter_grade("B+") == 87.0
    assert normalize_letter_grade("C") == 73.0
    assert normalize_letter_grade("F") == 45.0

    with pytest.raises(ValueError, match="Unrecognized letter grade"):
        normalize_letter_grade("Z")

def test_normalize_gpa():
    assert normalize_gpa(4.0, 4.0) == 100.0
    assert normalize_gpa(3.0, 4.0) == 75.0
    assert normalize_gpa(3.8, 4.0) == 95.0

    with pytest.raises(ValueError):
        normalize_gpa(-1.0, 4.0)

    with pytest.raises(ValueError):
        normalize_gpa(4.5, 4.0)
