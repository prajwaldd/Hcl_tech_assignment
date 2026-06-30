// Global State
let currentClaim = {
    id: "custom_claim_" + Date.now(),
    employee_name: "",
    department: "",
    purpose: "",
    submission_date: new Date().toISOString().split('T')[0],
    travel_start_date: "",
    travel_end_date: "",
    expenses: []
};

let sampleClaims = [];
let isAuditing = false;

// DOM Elements
document.addEventListener("DOMContentLoaded", () => {
    initApp();
});

// Initialize Application
async function initApp() {
    setupEventListeners();
    await fetchPolicy();
    await fetchSampleClaims();
    renderExpenses();
}

// ==========================================================================
// API CALLS
// ==========================================================================

async function fetchPolicy() {
    try {
        const response = await fetch("/api/policy");
        if (!response.ok) throw new Error("Failed to fetch policy");
        const data = await response.json();
        
        // Render policy markdown to HTML
        const policyHtml = parseMarkdown(data.policy);
        document.getElementById("policy-modal-body").innerHTML = policyHtml;
    } catch (error) {
        console.error("Error fetching policy:", error);
        document.getElementById("policy-modal-body").innerHTML = "<p class='text-danger'>Error loading travel policy from backend.</p>";
    }
}

async function fetchSampleClaims() {
    try {
        const response = await fetch("/api/sample-claims");
        if (!response.ok) throw new Error("Failed to fetch sample claims");
        sampleClaims = await response.json();
    } catch (error) {
        console.error("Error fetching sample claims:", error);
    }
}

// ==========================================================================
// EVENT LISTENERS & UI INTERACTIVITY
// ==========================================================================

function setupEventListeners() {
    // Modals
    const policyModal = document.getElementById("modal-policy");
    const expenseModal = document.getElementById("modal-expense");
    
    document.getElementById("btn-view-policy").addEventListener("click", () => {
        policyModal.classList.add("active");
    });
    
    document.getElementById("close-policy-modal").addEventListener("click", () => {
        policyModal.classList.remove("active");
    });
    
    document.getElementById("btn-add-expense").addEventListener("click", () => {
        openExpenseModal();
    });
    
    document.getElementById("close-expense-modal").addEventListener("click", () => {
        expenseModal.classList.remove("active");
    });
    
    document.getElementById("btn-cancel-expense").addEventListener("click", () => {
        expenseModal.classList.remove("active");
    });

    // Close modals on clicking outside
    window.addEventListener("click", (e) => {
        if (e.target === policyModal) policyModal.classList.remove("active");
        if (e.target === expenseModal) expenseModal.classList.remove("active");
    });

    // Load Sample Claim
    document.getElementById("select-sample-claim").addEventListener("change", (e) => {
        const claimId = e.target.value;
        const selected = sampleClaims.find(c => c.id === claimId);
        if (selected) {
            loadClaim(selected);
        }
    });

    // Sync Meta Inputs to State
    document.getElementById("input-employee-name").addEventListener("input", (e) => {
        currentClaim.employee_name = e.target.value;
    });
    document.getElementById("input-department").addEventListener("input", (e) => {
        currentClaim.department = e.target.value;
    });
    document.getElementById("input-purpose").addEventListener("input", (e) => {
        currentClaim.purpose = e.target.value;
    });
    document.getElementById("input-start-date").addEventListener("change", (e) => {
        currentClaim.travel_start_date = e.target.value;
    });
    document.getElementById("input-end-date").addEventListener("change", (e) => {
        currentClaim.travel_end_date = e.target.value;
    });

    // Conditionally show receipt details
    const receiptCheckbox = document.getElementById("check-receipt-attached");
    const receiptSection = document.getElementById("receipt-details-section");
    receiptCheckbox.addEventListener("change", () => {
        if (receiptCheckbox.checked) {
            receiptSection.classList.remove("hidden");
            // Auto-fill receipt details from expense form if empty
            document.getElementById("input-receipt-vendor").value = document.getElementById("input-expense-vendor").value;
            document.getElementById("input-receipt-amount").value = document.getElementById("input-expense-amount").value;
        } else {
            receiptSection.classList.add("hidden");
        }
    });

    // Save Expense Form
    document.getElementById("form-expense").addEventListener("submit", (e) => {
        e.preventDefault();
        saveExpense();
    });

    // Audit Claim
    document.getElementById("btn-submit-claim").addEventListener("click", () => {
        auditClaim();
    });

    // Manual Action Actions
    document.getElementById("btn-manual-approve").addEventListener("click", () => {
        submitManualAction("Approve");
    });
    document.getElementById("btn-manual-reject").addEventListener("click", () => {
        submitManualAction("Reject");
    });
}

// ==========================================================================
// CLAIM & EXPENSE STATE MANAGEMENT
// ==========================================================================

function loadClaim(claim) {
    // Clone claim to avoid modifying original sample
    currentClaim = JSON.parse(JSON.stringify(claim));
    
    // Fill inputs
    document.getElementById("input-employee-name").value = currentClaim.employee_name;
    document.getElementById("input-department").value = currentClaim.department;
    document.getElementById("input-purpose").value = currentClaim.purpose;
    document.getElementById("input-start-date").value = currentClaim.travel_start_date;
    document.getElementById("input-end-date").value = currentClaim.travel_end_date;
    
    renderExpenses();
    
    // Reset output panels
    resetOutputPanels();
}

function renderExpenses() {
    const container = document.getElementById("expenses-list-container");
    container.innerHTML = "";
    
    if (currentClaim.expenses.length === 0) {
        container.innerHTML = '<div class="empty-list-message">No expenses added yet.</div>';
        return;
    }
    
    currentClaim.expenses.forEach(exp => {
        const item = document.createElement("div");
        item.className = "expense-item";
        
        // Category Badge class
        let badgeClass = "badge-flight";
        if (exp.category === "Lodging") badgeClass = "badge-lodging";
        else if (exp.category === "Meals") badgeClass = "badge-meals";
        else if (exp.category === "Incidentals") badgeClass = "badge-incidentals";
        
        item.innerHTML = `
            <div class="expense-info">
                <div class="expense-title-row">
                    <span class="expense-category-badge ${badgeClass}">${exp.category}</span>
                    <span class="expense-vendor">${exp.vendor}</span>
                </div>
                <span class="expense-meta">${exp.date} &bull; ${exp.description || 'No description'}</span>
                ${exp.receipt_attached ? '<span class="expense-meta text-success" style="font-size:0.7rem"><i class="fa-solid fa-paperclip"></i> Receipt Attached</span>' : '<span class="expense-meta text-warning" style="font-size:0.7rem"><i class="fa-solid fa-circle-exclamation"></i> No Receipt</span>'}
            </div>
            <div class="expense-item-actions">
                <span class="expense-amount">$${exp.amount.toFixed(2)}</span>
                <button class="btn-icon btn-edit-exp" data-id="${exp.id}" title="Edit"><i class="fa-solid fa-pen-to-square" style="color:var(--color-text-muted)"></i></button>
                <button class="btn-icon btn-delete-exp" data-id="${exp.id}" title="Delete"><i class="fa-solid fa-trash"></i></button>
            </div>
        `;
        
        // Event Listeners
        item.querySelector(".btn-edit-exp").addEventListener("click", (e) => {
            e.stopPropagation();
            openExpenseModal(exp.id);
        });
        
        item.querySelector(".btn-delete-exp").addEventListener("click", (e) => {
            e.stopPropagation();
            deleteExpense(exp.id);
        });
        
        container.appendChild(item);
    });
}

function openExpenseModal(expenseId = null) {
    const modal = document.getElementById("modal-expense");
    const form = document.getElementById("form-expense");
    form.reset();
    
    // Reset receipt section
    document.getElementById("receipt-details-section").classList.add("hidden");
    
    if (expenseId) {
        // Edit Mode
        document.getElementById("expense-modal-title").innerText = "Edit Expense Item";
        const exp = currentClaim.expenses.find(e => e.id === expenseId);
        if (exp) {
            document.getElementById("input-expense-id").value = exp.id;
            document.getElementById("select-expense-category").value = exp.category;
            document.getElementById("input-expense-amount").value = exp.amount;
            document.getElementById("input-expense-date").value = exp.date;
            document.getElementById("input-expense-vendor").value = exp.vendor;
            document.getElementById("input-expense-description").value = exp.description;
            
            const receiptCheckbox = document.getElementById("check-receipt-attached");
            receiptCheckbox.checked = exp.receipt_attached;
            
            if (exp.receipt_attached && exp.receipt_metadata) {
                document.getElementById("receipt-details-section").classList.remove("hidden");
                document.getElementById("input-receipt-vendor").value = exp.receipt_metadata.vendor || "";
                document.getElementById("input-receipt-amount").value = exp.receipt_metadata.amount || "";
                
                const itemsList = exp.receipt_metadata.items || [];
                document.getElementById("input-receipt-items").value = itemsList.join("\n");
            }
        }
    } else {
        // Add Mode
        document.getElementById("expense-modal-title").innerText = "Add Expense Item";
        document.getElementById("input-expense-id").value = "";
        document.getElementById("input-expense-date").value = new Date().toISOString().split('T')[0];
    }
    
    modal.classList.add("active");
}

function saveExpense() {
    const id = document.getElementById("input-expense-id").value;
    const category = document.getElementById("select-expense-category").value;
    const amount = parseFloat(document.getElementById("input-expense-amount").value);
    const date = document.getElementById("input-expense-date").value;
    const vendor = document.getElementById("input-expense-vendor").value;
    const description = document.getElementById("input-expense-description").value;
    const receiptAttached = document.getElementById("check-receipt-attached").checked;
    
    let receiptMetadata = null;
    if (receiptAttached) {
        const rVendor = document.getElementById("input-receipt-vendor").value || vendor;
        const rAmount = parseFloat(document.getElementById("input-receipt-amount").value) || amount;
        const rItemsText = document.getElementById("input-receipt-items").value;
        const rItems = rItemsText ? rItemsText.split("\n").map(x => x.trim()).filter(x => x) : [];
        
        receiptMetadata = {
            amount: rAmount,
            date: date,
            vendor: rVendor,
            items: rItems
        };
    }
    
    const expenseData = {
        id: id || "exp_" + Date.now(),
        category,
        amount,
        date,
        vendor,
        description,
        receipt_attached: receiptAttached,
        receipt_metadata: receiptMetadata
    };
    
    if (id) {
        // Update
        const idx = currentClaim.expenses.findIndex(e => e.id === id);
        if (idx !== -1) currentClaim.expenses[idx] = expenseData;
    } else {
        // Add
        currentClaim.expenses.push(expenseData);
    }
    
    document.getElementById("modal-expense").classList.remove("active");
    renderExpenses();
}

function deleteExpense(expenseId) {
    currentClaim.expenses = currentClaim.expenses.filter(e => e.id !== expenseId);
    renderExpenses();
}

function resetOutputPanels() {
    // Reset console
    const consoleBody = document.getElementById("console-output");
    consoleBody.innerHTML = `
        <div class="console-welcome">
            <i class="fa-solid fa-robot welcome-bot-icon"></i>
            <h3>Awaiting Claim Submission</h3>
            <p>Click <strong>"Audit Claim with Agent"</strong> to watch the agent analyze the claim in real-time using policy lookup, receipt checks, and limit validations.</p>
        </div>
    `;
    
    // Reset decision
    document.getElementById("decision-output-placeholder").classList.remove("hidden");
    document.getElementById("decision-output-content").classList.add("hidden");
    
    // Reset card borders
    document.getElementById("decision-card").className = "card card-glow";
}

// ==========================================================================
// AGENT AUDIT WORKFLOW & ANIMATION
// ==========================================================================

async function auditClaim() {
    if (isAuditing) return;
    
    // Validations
    if (!currentClaim.employee_name) {
        alert("Please enter employee name.");
        return;
    }
    if (currentClaim.expenses.length === 0) {
        alert("Please add at least one expense to audit.");
        return;
    }
    
    isAuditing = true;
    
    // Set UI to loading state
    const btn = document.getElementById("btn-submit-claim");
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Auditing Claim...';
    
    const consoleBody = document.getElementById("console-output");
    consoleBody.innerHTML = "";
    
    // 1. Initial console logging
    appendConsoleLine("info", "Agent Initialization", "Initializing Travel Reimbursement Approval Agent...");
    await sleep(500);
    appendConsoleLine("info", "Intake Service", `Loading claim: ${currentClaim.id} for ${currentClaim.employee_name}`);
    await sleep(400);
    appendConsoleLine("info", "Context Grounding", "Retrieving corporate travel policy guidelines...");
    await sleep(600);
    
    try {
        // Send request to backend
        const response = await fetch("/api/evaluate", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(currentClaim)
        });
        
        if (!response.ok) {
            throw new Error("Evaluation failed: " + response.statusText);
        }
        
        const result = await response.json();
        
        // 2. Playback the audit trail steps with a beautiful delay to simulate real-time agentic reasoning!
        const auditTrail = result.audit_trail || [];
        
        for (let i = 0; i < auditTrail.length; i++) {
            const step = auditTrail[i];
            
            // Map status to console classes
            let type = "info";
            if (step.status.toLowerCase() === "success") type = "success";
            else if (step.status.toLowerCase() === "warning") type = "warning";
            else if (step.status.toLowerCase() === "danger") type = "danger";
            
            appendConsoleLine(type, step.step, step.details);
            await sleep(650); // Premium animation delay
        }
        
        // 3. Render final decision on the right
        renderDecision(result);
        
    } catch (error) {
        console.error("Error during audit:", error);
        appendConsoleLine("danger", "Agent Error", "An error occurred during agentic reasoning: " + error.message);
    } finally {
        isAuditing = false;
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-brain"></i> Audit Claim with Agent';
    }
}

function appendConsoleLine(type, step, details) {
    const consoleBody = document.getElementById("console-output");
    
    let icon = '<i class="fa-solid fa-info-circle"></i>';
    if (type === "success") icon = '<i class="fa-solid fa-check-circle"></i>';
    else if (type === "warning") icon = '<i class="fa-solid fa-exclamation-triangle"></i>';
    else if (type === "danger") icon = '<i class="fa-solid fa-times-circle"></i>';
    
    const line = document.createElement("div");
    line.className = `console-line ${type}`;
    line.innerHTML = `
        <div class="console-step-title">${icon} ${step}</div>
        <div class="console-details">${details}</div>
    `;
    
    consoleBody.appendChild(line);
    // Scroll to bottom
    consoleBody.scrollTop = consoleBody.scrollHeight;
}

function renderDecision(result) {
    // Hide placeholder, show content
    document.getElementById("decision-output-placeholder").classList.add("hidden");
    document.getElementById("decision-output-content").classList.remove("hidden");
    
    // Configure badge
    const badge = document.getElementById("decision-badge");
    badge.className = "badge";
    badge.innerText = result.decision.toUpperCase();
    
    // Set color cards depending on decision
    const card = document.getElementById("decision-card");
    card.className = "card card-glow";
    
    if (result.decision === "Approve") {
        badge.classList.add("badge-approve");
        card.style.borderColor = "var(--color-success-border)";
    } else if (result.decision === "Partially Approve") {
        badge.classList.add("badge-partial");
        card.style.borderColor = "var(--color-warning-border)";
    } else if (result.decision === "Reject") {
        badge.classList.add("badge-reject");
        card.style.borderColor = "var(--color-danger-border)";
    } else {
        badge.classList.add("badge-review");
        card.style.borderColor = "rgba(139, 92, 246, 0.4)";
    }
    
    // Confidence score
    document.getElementById("confidence-value").innerText = `${Math.round(result.confidence_score * 100)}%`;
    
    // Financials
    document.getElementById("stat-claimed-amount").innerText = `$${result.total_claimed.toFixed(2)}`;
    document.getElementById("stat-approved-amount").innerText = `$${result.approved_amount.toFixed(2)}`;
    document.getElementById("stat-deducted-amount").innerText = `$${result.deducted_amount.toFixed(2)}`;
    
    // Narrative Explanation
    document.getElementById("decision-explanation").innerText = result.explanation;
    
    // Deductions table
    const deductionsSection = document.getElementById("section-deductions");
    const tableBody = document.getElementById("table-deductions-body");
    tableBody.innerHTML = "";
    
    if (result.deductions && result.deductions.length > 0) {
        deductionsSection.classList.remove("hidden");
        result.deductions.forEach(d => {
            const row = document.createElement("tr");
            row.innerHTML = `
                <td>$${d.amount.toFixed(2)}</td>
                <td>${d.reason}</td>
                <td><span style="font-weight:600">${d.rule_reference}</span></td>
            `;
            tableBody.appendChild(row);
        });
    } else {
        deductionsSection.classList.add("hidden");
    }
    
    // Missing docs section
    const missingDocsSection = document.getElementById("section-missing-docs");
    const missingDocsList = document.getElementById("list-missing-docs");
    missingDocsList.innerHTML = "";
    
    if (result.missing_documents && result.missing_documents.length > 0) {
        missingDocsSection.classList.remove("hidden");
        result.missing_documents.forEach(doc => {
            const li = document.createElement("li");
            li.innerText = doc;
            missingDocsList.appendChild(li);
        });
    } else {
        missingDocsSection.classList.add("hidden");
    }
    
    // Violations section
    const violationsSection = document.getElementById("section-violations");
    const violationsList = document.getElementById("list-violations");
    violationsList.innerHTML = "";
    
    if (result.policy_violations && result.policy_violations.length > 0) {
        violationsSection.classList.remove("hidden");
        result.policy_violations.forEach(v => {
            const li = document.createElement("li");
            li.innerText = v;
            violationsList.appendChild(li);
        });
    } else {
        violationsSection.classList.add("hidden");
    }
    
    // Manual Action controls
    const manualActionSection = document.getElementById("section-manual-action");
    if (result.decision === "Manual Review") {
        manualActionSection.classList.remove("hidden");
        document.getElementById("input-override-notes").value = "";
    } else {
        manualActionSection.classList.add("hidden");
    }
}

// Submit Manual Review Action
async function submitManualAction(decision) {
    const approver = document.getElementById("input-approver-name").value || "Finance Auditor";
    const notes = document.getElementById("input-override-notes").value || `Manually reviewed and ${decision.toLowerCase()}d.`;
    
    try {
        appendConsoleLine("info", "Manual Override", `Submitting manual ${decision.toLowerCase()} by ${approver}...`);
        
        const response = await fetch(`/api/manual-action/${currentClaim.id}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                decision,
                approver,
                notes
            })
        });
        
        if (!response.ok) throw new Error("Failed to submit manual action");
        const updatedResult = await response.json();
        
        // Re-render
        appendConsoleLine(decision === "Approve" ? "success" : "danger", "Manual Action Applied", `Claim status successfully updated to: ${decision}`);
        renderDecision(updatedResult);
        
    } catch (error) {
        console.error("Error applying manual action:", error);
        alert("Error applying manual action: " + error.message);
    }
}

// ==========================================================================
// UTILITY FUNCTIONS
// ==========================================================================

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Simple Markdown to HTML parser for policy viewing
function parseMarkdown(markdown) {
    let html = markdown;
    
    // Replace Headers
    html = html.replace(/^# (.*?)$/gm, '<h1>$1</h1>');
    html = html.replace(/^## (.*?)$/gm, '<h2>$2 $1</h2>'); // We split and extract
    html = html.replace(/^### (.*?)$/gm, '<h3>$1</h3>');
    
    // Make sure secondary headers look correct
    html = html.replace(/<h2>\s*\d+\.\s*(.*?)<\/h2>/g, '<h2>$1</h2>');
    
    // Bold text
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    
    // Bullet lists
    // Replace lines starting with * or - with list items
    html = html.replace(/^\*\s*(.*?)$/gm, '<li>$1</li>');
    html = html.replace(/^-\s*(.*?)$/gm, '<li>$1</li>');
    
    // Wrap consecutive list items in <ul>
    // This is a simple approximation
    html = html.replace(/(<li>.*<\/li>)/gs, (match) => {
        return `<ul>${match}</ul>`;
    });
    
    // Fix nesting of consecutive <ul>
    html = html.replace(/<\/ul>\s*<ul>/g, '');
    
    // Replace double newlines with paragraphs
    html = html.replace(/\n\n/g, '<br>');
    
    return html;
}
