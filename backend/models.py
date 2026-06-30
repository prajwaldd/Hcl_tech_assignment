from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any

class ReceiptMetadata(BaseModel):
    amount: float
    date: str
    vendor: str
    items: List[str] = []

class Expense(BaseModel):
    id: str
    category: str  # Flight, Lodging, Meals, Incidentals, etc.
    amount: float
    date: str
    vendor: str
    description: str
    receipt_attached: bool
    receipt_metadata: Optional[ReceiptMetadata] = None

class Claim(BaseModel):
    id: str
    employee_name: str
    department: str
    purpose: str
    submission_date: str
    travel_start_date: str
    travel_end_date: str
    expenses: List[Expense]

class Deduction(BaseModel):
    amount: float
    reason: str
    rule_reference: str

class AuditTrailItem(BaseModel):
    step: str
    status: str  # Success, Warning, Info, Danger
    details: str

class AgentDecision(BaseModel):
    decision: str  # Approve, Partially Approve, Reject, Manual Review
    total_claimed: float
    approved_amount: float
    deducted_amount: float
    deductions: List[Deduction] = []
    missing_documents: List[str] = []
    policy_violations: List[str] = []
    confidence_score: float
    explanation: str
    audit_trail: List[AuditTrailItem] = []

class ManualReviewAction(BaseModel):
    decision: str  # Approve, Reject
    approver: str
    notes: str
