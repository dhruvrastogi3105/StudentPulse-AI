"""Assessment Score Normalization Module

Normalizes various academic and technical evaluation scoring schemes
into a unified, standardized 0-100 scale.
"""

from typing import Union

LETTER_GRADE_SCALE = {
    "A+": 98.0,
    "A": 94.0,
    "A-": 90.0,
    "B+": 87.0,
    "B": 83.0,
    "B-": 80.0,
    "C+": 77.0,
    "C": 73.0,
    "C-": 70.0,
    "D+": 67.0,
    "D": 63.0,
    "D-": 60.0,
    "F": 45.0,
}

def normalize_score(raw_score: float, max_score: float) -> float:
    """Normalize a raw score against a maximum score to a 0-100 float scale.
    
    Args:
        raw_score: The points earned by the student.
        max_score: The maximum possible points for the assessment.
        
    Returns:
        A float value between 0.0 and 100.0.
        
    Raises:
        ValueError: If max_score <= 0 or raw_score < 0.
    """
    if max_score <= 0:
        raise ValueError(f"Maximum score must be strictly greater than 0, received {max_score}")
    if raw_score < 0:
        raise ValueError(f"Raw score cannot be negative, received {raw_score}")

    normalized = (raw_score / max_score) * 100.0
    # Guard against rounding/bonus exceeding 100
    return round(min(100.0, max(0.0, normalized)), 1)


def normalize_letter_grade(grade: str) -> float:
    """Normalize a standard letter grade to a 0-100 float.
    
    Args:
        grade: E.g., 'A', 'B+', 'C-' (case-insensitive).
        
    Returns:
        The mapped 0-100 float.
        
    Raises:
        ValueError: If the grade is unmapped.
    """
    cleaned = grade.strip().upper()
    if cleaned in LETTER_GRADE_SCALE:
        return LETTER_GRADE_SCALE[cleaned]
    raise ValueError(f"Unrecognized letter grade: '{grade}'. Expected one of {list(LETTER_GRADE_SCALE.keys())}")


def normalize_gpa(gpa: float, max_gpa: float = 4.0) -> float:
    """Normalize a GPA score (e.g. 3.7 / 4.0) to a 0-100 scale.
    
    Args:
        gpa: The earned GPA.
        max_gpa: The maximum GPA scale (default 4.0).
        
    Returns:
        Normalized 0-100 score.
    """
    if max_gpa <= 0:
        raise ValueError("max_gpa must be greater than 0")
    if gpa < 0 or gpa > max_gpa:
        raise ValueError(f"gpa must be between 0 and {max_gpa}, received {gpa}")
    return round((gpa / max_gpa) * 100.0, 1)
