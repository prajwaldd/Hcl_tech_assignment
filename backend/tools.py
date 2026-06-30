from typing import Dict, Any, List
import re
from backend.data_store import store

def lookup_policy_rules(category: str) -> str:
    """
    Looks up corporate travel policy rules for a specific expense category.
    Categories include: 'Flight', 'Lodging', 'Meals', 'Receipts', 'General'.
    """
    policy = store.get_policy()
    category_lower = category.lower()
    
    # Simple regex search to extract relevant section
    sections = re.split(r'\n##\s+', policy)
    
    for section in sections:
        header_line = section.split('\n')[0]
        if category_lower in header_line.lower():
            return f"Policy Section: {header_line}\n" + "\n".join(section.split('\n')[1:])
            
    # Return general policy if specific section not found
    return "Policy Section: General Rules\n" + sections[0]

def check_category_limits(category: str, amount: float, details: Dict[str, Any]) -> Dict[str, Any]:
    """
    Checks if a specific expense amount exceeds corporate limits.
    
    Parameters:
    - category: 'Flight', 'Lodging', or 'Meals'
    - amount: The total claimed amount for this expense
    - details: A dictionary containing:
        - For Lodging: 'city' (str), 'nights' (int)
        - For Meals: 'date' (str)
        - For Flight: 'flight_class' (str), 'is_international' (bool), 'duration_hours' (float)
    """
    category_lower = category.lower()
    
    if "lodging" in category_lower:
        city = details.get("city", "Other").strip()
        nights = int(details.get("nights", 1))
        
        tier1_cities = ["new york", "new york city", "nyc", "san francisco", "sf", "london", "tokyo"]
        is_tier1 = any(t in city.lower() for t in tier1_cities)
        
        limit_per_night = 250.00 if is_tier1 else 150.00
        total_limit = limit_per_night * nights
        excess = max(0.0, amount - total_limit)
        
        return {
            "valid": excess == 0.0,
            "limit_per_night": limit_per_night,
            "total_limit": total_limit,
            "excess_amount": excess,
            "city_tier": "Tier 1 ($250/night)" if is_tier1 else "Standard ($150/night)",
            "reason": f"Lodging cap for {city} is ${limit_per_night}/night. Total limit for {nights} nights is ${total_limit}." if excess > 0 else "Within limits."
        }
        
    elif "meal" in category_lower:
        # Meals are capped at $75 per day
        days = int(details.get("days", 1))
        limit_per_day = 75.00
        total_limit = limit_per_day * days
        excess = max(0.0, amount - total_limit)
        
        return {
            "valid": excess == 0.0,
            "limit_per_day": limit_per_day,
            "total_limit": total_limit,
            "excess_amount": excess,
            "reason": f"Meal limit is ${limit_per_day}/day. Total limit is ${total_limit}." if excess > 0 else "Within limits."
        }
        
    elif "flight" in category_lower:
        flight_class = details.get("flight_class", "Economy").strip()
        is_international = bool(details.get("is_international", False))
        duration_hours = float(details.get("duration_hours", 0.0))
        
        if "first" in flight_class.lower():
            return {
                "valid": False,
                "excess_amount": amount,
                "reason": "First Class flights are strictly prohibited under Section 1."
            }
        elif "business" in flight_class.lower():
            if is_international and duration_hours >= 8.0:
                return {
                    "valid": True,
                    "excess_amount": 0.0,
                    "reason": "Business Class is allowed for international flights exceeding 8 hours."
                }
            elif is_international and duration_hours >= 7.0:
                # Borderline case - flag for manual review
                return {
                    "valid": True,
                    "requires_manual_review": True,
                    "excess_amount": 0.0,
                    "reason": f"Business Class flight duration is {duration_hours} hours. Policy requires > 8 hours. Borderline case."
                }
            else:
                return {
                    "valid": False,
                    "excess_amount": amount,
                    "reason": f"Business Class not allowed. Flight is {'domestic' if not is_international else 'international under 8 hours (' + str(duration_hours) + 'h)'}."
                }
        else:
            return {
                "valid": True,
                "excess_amount": 0.0,
                "reason": "Economy class flight is compliant."
            }
            
    return {"valid": True, "excess_amount": 0.0, "reason": "No limits defined for this category."}

def validate_receipt(expense_id: str, claim_amount: float, receipt_metadata: Dict[str, Any] = None) -> Dict[str, Any]:
    """
    Validates receipt presence, matches amounts, and checks for prohibited items (e.g. alcohol).
    
    Parameters:
    - expense_id: ID of the expense
    - claim_amount: Amount claimed by the employee
    - receipt_metadata: Metadata of the receipt (if attached)
    """
    # 1. Check if receipt is required (expenses > $25)
    if claim_amount > 25.00 and not receipt_metadata:
        return {
            "valid": False,
            "missing_receipt": True,
            "amount_mismatch": False,
            "prohibited_items_found": [],
            "reason": f"Expense of ${claim_amount} exceeds the $25 threshold and is missing a receipt."
        }
        
    if not receipt_metadata:
        return {
            "valid": True,
            "missing_receipt": False,
            "amount_mismatch": False,
            "prohibited_items_found": [],
            "reason": "No receipt required (under $25)."
        }
        
    # 2. Check amount match
    receipt_amount = float(receipt_metadata.get("amount", 0.0))
    if abs(receipt_amount - claim_amount) > 0.01:
        return {
            "valid": False,
            "missing_receipt": False,
            "amount_mismatch": True,
            "prohibited_items_found": [],
            "reason": f"Receipt amount (${receipt_amount}) does not match claimed amount (${claim_amount})."
        }
        
    # 3. Check for prohibited items (alcohol, etc.)
    items = receipt_metadata.get("items", [])
    prohibited_keywords = ["wine", "beer", "alcohol", "cocktail", "whiskey", "vodka", "champagne", "liquor", "spirits", "chardonnay", "cabernet", "merlot", "bar tab"]
    found_prohibited = []
    prohibited_amount = 0.0
    
    for item in items:
        # Check if item name contains any prohibited keyword
        item_lower = item.lower()
        for kw in prohibited_keywords:
            if kw in item_lower:
                # Try to extract price from item string, e.g. "Wine: $30.00" or "Cabernet Sauvignon Wine: 30"
                price_match = re.search(r'\$?(\d+(?:\.\d{2})?)', item)
                item_price = 0.0
                if price_match:
                    item_price = float(price_match.group(1))
                
                found_prohibited.append({
                    "item": item,
                    "category": "Alcohol",
                    "estimated_amount": item_price
                })
                prohibited_amount += item_price
                break # Move to next item
                
    if found_prohibited:
        return {
            "valid": False,
            "missing_receipt": False,
            "amount_mismatch": False,
            "prohibited_items_found": found_prohibited,
            "prohibited_amount": prohibited_amount,
            "reason": f"Prohibited items found: {', '.join([x['item'] for x in found_prohibited])}. Total alcohol charge: ${prohibited_amount}."
        }
        
    return {
        "valid": True,
        "missing_receipt": False,
        "amount_mismatch": False,
        "prohibited_items_found": [],
        "reason": "Receipt is valid and contains no prohibited items."
    }

def detect_duplicate_claim(employee_name: str, date: str, amount: float, vendor: str) -> Dict[str, Any]:
    """
    Checks historical claims database for an identical expense claim.
    Identical is defined as same employee, same date, same amount, and same vendor.
    """
    past_claims = store.get_past_claims()
    
    for claim in past_claims:
        # Only check approved claims or all past claims
        for exp in claim.get("expenses", []):
            if (claim.get("employee_name", "").lower() == employee_name.lower() and
                exp.get("date") == date and
                abs(exp.get("amount", 0.0) - amount) < 0.01 and
                exp.get("vendor", "").lower() == vendor.lower()):
                
                return {
                    "is_duplicate": True,
                    "duplicate_claim_id": claim.get("id"),
                    "duplicate_expense_id": exp.get("id"),
                    "reason": f"Duplicate of previous claim {claim.get('id')} submitted on {claim.get('submission_date')}."
                }
                
    return {
        "is_duplicate": False,
        "reason": "No duplicate found in past claims database."
    }
