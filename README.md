# Travel Reimbursement Approval Agent

A lightweight, practical, and highly visual **Travel Reimbursement Approval Agent** built from scratch. This project features an agentic workflow in Python using the Gemini API (with a robust deterministic fallback) to audit travel claims, and a premium single-page web dashboard to visualize the agent's step-by-step reasoning, tool calls, and decisions.

---

## 🌟 Key Features

1. **Intelligent Claim Intake**: Accepts reimbursement claims containing multiple itemized expenses, dates, vendors, descriptions, and receipt metadata.
2. **Context Grounding**: References a corporate travel policy (`data/travel_policy.md`) to evaluate expenses.
3. **Agentic Tool Usage**: The agent has access to four specialized tools:
   - **Policy Lookup**: Queries specific travel policy clauses.
   - **Limit Checker**: Computes limits and excess amounts for Flights, Lodging, and Meals.
   - **Receipt Validator**: Verifies receipt matching and flags prohibited purchases (e.g., alcohol).
   - **Duplicate Detector**: Scans historical claims to prevent double-reimbursement.
4. **Hybrid Agentic Reasoning**: Uses the Gemini API (`gemini-1.5-flash`) via structured outputs to synthesize tool findings, handle exceptions, write detailed explanations, and assign confidence scores. 
5. **No-Key Robustness**: Automatically falls back to a deterministic rule-based engine if no `GEMINI_API_KEY` is provided, making the application 100% functional out-of-the-box.
6. **Premium Web Dashboard**: A glassmorphic dark-themed UI that plays back the agent's audit trail in real-time, displays financial breakdowns, and provides interactive controls for manual manager reviews.

---

## 🛠️ Tech Stack

- **Backend**: Python, FastAPI, Uvicorn, Pydantic, Google GenAI SDK (`google-generativeai`)
- **Frontend**: HTML5, CSS3 (Vanilla CSS with custom HSL palettes, glassmorphism, and micro-animations), JavaScript (Vanilla ES6)
- **Testing**: Python `unittest` library

---

## 📁 Project Structure

```text
hcl_tech/
│
├── backend/
│   ├── __init__.py
│   ├── app.py           # FastAPI server & static file serving
│   ├── agent.py         # Agentic reasoning loop & Gemini integration
│   ├── tools.py         # Agent tools (policy, limits, receipts, duplicates)
│   ├── models.py        # Pydantic schemas (Claim, Expense, AgentDecision, etc.)
│   └── data_store.py    # Mock database manager
│
├── frontend/
│   ├── index.html       # Single-page dashboard
│   ├── style.css        # Premium glassmorphic styling & animations
│   └── app.js           # Interactive UI logic & real-time audit trail
│
├── data/
│   ├── travel_policy.md # The corporate travel policy (ground truth)
│   ├── sample_claims.json # 5 sample claims (covering all decision paths)
│   └── past_claims.json # Historic claims for duplicate detection
│
├── .env.example         # Environment variables template
├── requirements.txt     # Python dependencies
├── test_agent.py        # Automated test suite
└── README.md            # Project documentation (this file)
```

---

## 🚀 Installation & Setup

### 1. Clone or Copy the Project
Ensure all files are placed in your project directory (e.g., `c:\Users\prajw\OneDrive\Desktop\hcl_tech`).

### 2. Install Dependencies
Create a virtual environment (optional but recommended) and install the required packages:
```bash
pip install -r requirements.txt
```

### 3. Configure Environment Variables
Create a `.env` file in the root directory:
```bash
copy .env.example .env
```
Open `.env` and add your Gemini API Key:
```env
GEMINI_API_KEY=your_actual_gemini_api_key_here
PORT=8000
HOST=127.0.0.1
```
> **Note**: If you do not have a Gemini API key, you can leave it blank. The agent will automatically run in **Deterministic Fallback Mode**, executing the exact same business logic and yielding the same decisions, but without GenAI text generation.

---

## 🏃 How to Run

### 1. Run the Backend Server
Start the FastAPI server using Uvicorn:
```bash
python -m uvicorn backend.app:app --reload
```
You should see output indicating the server is running, for example:
`INFO:     Uvicorn running on http://127.0.0.1:8000 (Press CTRL+C to quit)`

### 2. Open the Web Dashboard
Open your web browser and navigate to:
[http://127.0.0.1:8000](http://127.0.0.1:8000)

### 3. Run the Automated Tests
Verify the agent's logic across all scenarios by running the test suite:
```bash
python test_agent.py
```

---

## 📊 Demo Scenarios & Expected Outcomes

Our `data/sample_claims.json` contains 5 pre-configured scenarios that you can load directly from the dropdown in the UI:

1. **Claim 1: Alice Smith (Approved)**
   - *Details*: Domestic trip with Economy flight, lodging under the $150 limit ($140), receipts attached, and a compliant pizza dinner.
   - *Expected Decision*: **Approve** (100% of claimed amount reimbursed).
2. **Claim 2: Bob Jones (Partially Approved)**
   - *Details*: Lodging in Austin (Non-Tier 1) at $220/night (exceeds $150 limit by $70/night * 2 = $140). Dinner receipt includes a $30 wine charge.
   - *Expected Decision*: **Partially Approve** (Deducts $140 lodging excess and $30 alcohol; approves the remaining $710.00).
3. **Claim 3: Charlie Brown (Rejected)**
   - *Details*: Domestic flight booked in First Class (strictly prohibited) and a $350 steakhouse dinner with no receipt.
   - *Expected Decision*: **Reject** (Critical policy violations).
4. **Claim 4: Diana Prince (Manual Review)**
   - *Details*: Business Class flight from NYC to London with a duration of 7.5 hours. Policy requires international flights to be > 8 hours for Business Class.
   - *Expected Decision*: **Manual Review** (Routable borderline case. Enables the "Manager Review Action" panel in the UI so a manager can manually Approve or Reject).
5. **Claim 5: Evan Wright (Duplicate Detection)**
   - *Details*: A flight expense matching a previously approved claim in `past_claims.json` (same date, vendor, employee, and amount).
   - *Expected Decision*: **Reject** (Flagged as duplicate).

---

## 🧠 Assumptions & Limitations

1. **OCR Mocking**: Receipt validation assumes that a separate OCR service has parsed the receipt image into metadata (vendor, date, amount, and itemized line items). In a production system, an OCR model (like Gemini 1.5 Flash's multimodal capability) would extract this text directly from a receipt image/PDF.
2. **Flight Duration**: Flight duration is parsed from the expense description or receipt metadata using simple regex patterns.
3. **Currency**: All amounts are assumed to be in USD ($).
4. **Stateless Store**: The processed claims are stored in-memory. Restarting the FastAPI server resets the database of processed claims.
