from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os
import uvicorn

from backend.models import Claim, AgentDecision, ManualReviewAction
from backend.data_store import store
from backend.agent import evaluate_claim

app = FastAPI(
    title="Travel Reimbursement Approval Agent API",
    description="Backend API for evaluating travel reimbursement claims using agentic workflows.",
    version="1.0.0"
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API Endpoints

@app.get("/api/policy")
async def get_policy():
    """Returns the corporate travel policy."""
    return {"policy": store.get_policy()}

@app.get("/api/sample-claims")
async def get_sample_claims():
    """Returns the list of 5 sample claims."""
    return store.get_sample_claims()

@app.get("/api/past-claims")
async def get_past_claims():
    """Returns the list of historical claims."""
    return store.get_past_claims()

@app.post("/api/evaluate", response_model=AgentDecision)
async def evaluate_reimbursement_claim(claim: Claim):
    """
    Evaluates a travel reimbursement claim using the agentic workflow.
    Stores the result in the data store.
    """
    try:
        # Run agentic evaluation
        decision = evaluate_claim(claim)
        
        # Save to processed claims store
        store.save_processed_claim(claim.id, claim.model_dump(), decision.model_dump())
        
        return decision
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to evaluate claim: {str(e)}")

@app.post("/api/manual-action/{claim_id}")
async def apply_manual_action(claim_id: str, action: ManualReviewAction):
    """
    Applies a manual manager decision (Approve or Reject) to a claim
    currently in the 'Manual Review' state.
    """
    processed = store.get_processed_claim(claim_id)
    if not processed:
        raise HTTPException(status_code=404, detail=f"Claim {claim_id} not found in processed records.")
        
    result = processed["result"]
    if result["decision"] != "Manual Review":
        raise HTTPException(status_code=400, detail=f"Claim {claim_id} is not in Manual Review state.")
        
    # Update decision
    result["decision"] = "Approve" if action.decision == "Approve" else "Reject"
    result["explanation"] = f"Manually reviewed and {action.decision.lower()}d by {action.approver}. Notes: {action.notes}"
    result["confidence_score"] = 1.0
    
    # Add audit trail item
    result["audit_trail"].append({
        "step": f"Manual Action by {action.approver}",
        "status": "Success" if action.decision == "Approve" else "Danger",
        "details": f"Decision overridden to {action.decision}. Notes: {action.notes}"
    })
    
    # Save back
    store.save_processed_claim(claim_id, processed["claim"], result)
    
    return result

@app.get("/api/processed-claims")
async def get_processed_claims():
    """Returns all processed claims."""
    return store.get_all_processed_claims()

# Mount frontend static files
frontend_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend")
if os.path.exists(frontend_path):
    app.mount("/", StaticFiles(directory=frontend_path, html=True), name="frontend")
else:
    print(f"Warning: Frontend directory not found at {frontend_path}")

if __name__ == "__main__":
    port = int(os.getenv("PORT", 8000))
    host = os.getenv("HOST", "127.0.0.1")
    print(f"Starting server at http://{host}:{port}")
    uvicorn.run("backend.app:app", host=host, port=port, reload=True)
