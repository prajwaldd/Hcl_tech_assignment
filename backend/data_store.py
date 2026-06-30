import os
import json
from typing import List, Dict, Any, Optional

class DataStore:
    def __init__(self):
        self.base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        self.data_dir = os.path.join(self.base_dir, "data")
        
        self.policy_text = ""
        self.sample_claims: List[Dict[str, Any]] = []
        self.past_claims: List[Dict[str, Any]] = []
        self.processed_claims: Dict[str, Dict[str, Any]] = {}  # In-memory storage for evaluated claims
        
        self.load_data()

    def load_data(self):
        # Load Travel Policy
        policy_path = os.path.join(self.data_dir, "travel_policy.md")
        if os.path.exists(policy_path):
            with open(policy_path, "r", encoding="utf-8") as f:
                self.policy_text = f.read()
        else:
            self.policy_text = "Policy file not found."

        # Load Sample Claims
        sample_claims_path = os.path.join(self.data_dir, "sample_claims.json")
        if os.path.exists(sample_claims_path):
            with open(sample_claims_path, "r", encoding="utf-8") as f:
                self.sample_claims = json.load(f)

        # Load Past Claims
        past_claims_path = os.path.join(self.data_dir, "past_claims.json")
        if os.path.exists(past_claims_path):
            with open(past_claims_path, "r", encoding="utf-8") as f:
                self.past_claims = json.load(f)

    def get_policy(self) -> str:
        return self.policy_text

    def get_sample_claims(self) -> List[Dict[str, Any]]:
        return self.sample_claims

    def get_past_claims(self) -> List[Dict[str, Any]]:
        return self.past_claims

    def get_claim_by_id(self, claim_id: str) -> Optional[Dict[str, Any]]:
        # Check samples first
        for claim in self.sample_claims:
            if claim["id"] == claim_id:
                return claim
        # Check processed
        return self.processed_claims.get(claim_id)

    def save_processed_claim(self, claim_id: str, claim_data: Dict[str, Any], decision_data: Dict[str, Any]):
        self.processed_claims[claim_id] = {
            "claim": claim_data,
            "result": decision_data
        }

    def get_processed_claim(self, claim_id: str) -> Optional[Dict[str, Any]]:
        return self.processed_claims.get(claim_id)

    def get_all_processed_claims(self) -> List[Dict[str, Any]]:
        return list(self.processed_claims.values())

# Global instance
store = DataStore()
