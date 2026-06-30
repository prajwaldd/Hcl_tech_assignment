import unittest
import json
import os
import sys

# Add the project root to the python path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from backend.models import Claim
from backend.agent import evaluate_claim
from backend.data_store import store

class TestTravelReimbursementAgent(unittest.TestCase):
    
    @classmethod
    def setUpClass(cls):
        # DataStore is initialized automatically on import, which loads the sample claims
        cls.claims = store.get_sample_claims()
        
    def test_claim_1_approved(self):
        """Claim 1 (Alice Smith) should be fully Approved."""
        claim_data = next(c for c in self.claims if c["id"] == "claim_001")
        claim = Claim.model_validate(claim_data)
        
        result = evaluate_claim(claim)
        
        print(f"\n[Test Claim 1] Employee: {claim.employee_name}")
        print(f"Decision: {result.decision}")
        print(f"Explanation: {result.explanation}")
        print(f"Approved: ${result.approved_amount:.2f} / Claimed: ${result.total_claimed:.2f}")
        
        self.assertEqual(result.decision, "Approve")
        self.assertEqual(result.approved_amount, result.total_claimed)
        self.assertEqual(result.deducted_amount, 0.0)
        self.assertEqual(len(result.deductions), 0)
        self.assertEqual(len(result.missing_documents), 0)

    def test_claim_2_partially_approved(self):
        """Claim 2 (Bob Jones) should be Partially Approved with deductions for lodging excess and alcohol."""
        claim_data = next(c for c in self.claims if c["id"] == "claim_002")
        claim = Claim.model_validate(claim_data)
        
        result = evaluate_claim(claim)
        
        print(f"\n[Test Claim 2] Employee: {claim.employee_name}")
        print(f"Decision: {result.decision}")
        print(f"Explanation: {result.explanation}")
        print(f"Deducted: ${result.deducted_amount:.2f} / Claimed: ${result.total_claimed:.2f}")
        
        self.assertEqual(result.decision, "Partially Approve")
        self.assertGreater(result.deducted_amount, 0)
        
        # Verify specific deductions (alcohol and lodging)
        reasons = [d.reason.lower() for d in result.deductions]
        self.assertTrue(any("alcohol" in r or "wine" in r or "non-reimbursable" in r for r in reasons))
        self.assertTrue(any("lodging" in r or "exceeds" in r for r in reasons))

    def test_claim_3_rejected(self):
        """Claim 3 (Charlie Brown) should be Rejected due to First Class booking class."""
        claim_data = next(c for c in self.claims if c["id"] == "claim_003")
        claim = Claim.model_validate(claim_data)
        
        result = evaluate_claim(claim)
        
        print(f"\n[Test Claim 3] Employee: {claim.employee_name}")
        print(f"Decision: {result.decision}")
        print(f"Explanation: {result.explanation}")
        
        # In our policy, First Class is strictly prohibited.
        self.assertEqual(result.decision, "Reject")

    def test_claim_4_manual_review(self):
        """Claim 4 (Diana Prince) should be routed to Manual Review due to borderline flight class duration."""
        claim_data = next(c for c in self.claims if c["id"] == "claim_004")
        claim = Claim.model_validate(claim_data)
        
        result = evaluate_claim(claim)
        
        print(f"\n[Test Claim 4] Employee: {claim.employee_name}")
        print(f"Decision: {result.decision}")
        print(f"Explanation: {result.explanation}")
        
        self.assertEqual(result.decision, "Manual Review")

    def test_claim_5_duplicate_rejection(self):
        """Claim 5 (Evan Wright) should be flagged as a Duplicate and have its amount deducted."""
        claim_data = next(c for c in self.claims if c["id"] == "claim_005")
        claim = Claim.model_validate(claim_data)
        
        result = evaluate_claim(claim)
        
        print(f"\n[Test Claim 5] Employee: {claim.employee_name}")
        print(f"Decision: {result.decision}")
        print(f"Explanation: {result.explanation}")
        
        self.assertEqual(result.decision, "Reject")
        self.assertEqual(result.approved_amount, 0.0)
        self.assertEqual(result.deducted_amount, result.total_claimed)
        self.assertTrue(any("duplicate" in d.reason.lower() for d in result.deductions))

if __name__ == "__main__":
    unittest.main()
