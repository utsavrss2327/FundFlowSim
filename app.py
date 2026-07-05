import os
import json
import urllib.request
import urllib.parse
from datetime import datetime, timedelta
from flask import Flask, jsonify, request, send_from_directory
import threading

app = Flask(__name__, static_folder='static', template_folder='templates')

# In-memory cache for mutual fund performance
MF_CACHE = {
    "suggestions": None,
    "last_updated": None
}
MF_CACHE_LOCK = threading.Lock()

TOP_FUNDS = [
    {"code": "122639", "name": "Parag Parikh Flexi Cap Fund (Direct)", "category": "Flexi Cap"},
    {"code": "118778", "name": "Nippon India Small Cap Fund (Direct)", "category": "Small Cap"},
    {"code": "105758", "name": "HDFC Mid-Cap Opportunities Fund (Direct)", "category": "Mid Cap"},
    {"code": "103004", "name": "SBI Bluechip Fund (Direct Growth)", "category": "Large Cap"},
    {"code": "120847", "name": "Quant Active Fund (Direct Growth)", "category": "Multi Cap"},
    {"code": "135799", "name": "Tata Digital India Fund (Direct Growth)", "category": "Sectoral/Thematic"}
]

import ssl

# Create unverified SSL context to bypass macOS Python SSL certificate errors
ssl_context = ssl._create_unverified_context()

def fetch_json(url):
    try:
        req = urllib.request.Request(
            url, 
            headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'}
        )
        with urllib.request.urlopen(req, timeout=8, context=ssl_context) as response:
            return json.loads(response.read().decode())
    except Exception as e:
        print(f"Error fetching {url}: {e}")
        return None

def calculate_cagr(data, years):
    if not data or len(data) < 2:
        return None
    
    try:
        latest_nav = float(data[0]['nav'])
        latest_date = datetime.strptime(data[0]['date'], "%d-%m-%Y")
    except Exception:
        return None
        
    target_date = latest_date - timedelta(days=int(years * 365.25))
    
    closest_item = None
    closest_diff = None
    
    for item in data:
        try:
            item_date = datetime.strptime(item['date'], "%d-%m-%Y")
            diff = abs((item_date - target_date).days)
            if diff < 20: # Allow a 20-day window around holidays/weekends
                if closest_diff is None or diff < closest_diff:
                    closest_diff = diff
                    closest_item = item
        except Exception:
            continue
            
    if closest_item:
        try:
            past_nav = float(closest_item['nav'])
            if past_nav > 0:
                cagr = (latest_nav / past_nav) ** (1.0 / years) - 1.0
                return round(cagr * 100, 2)
        except Exception:
            pass
    return None

def get_fund_performance(code, name, category):
    url = f"https://api.mfapi.in/mf/{code}"
    res = fetch_json(url)
    if not res or "data" not in res or not res["data"]:
        return None
        
    data = res["data"]
    latest_nav = float(data[0]["nav"])
    latest_date = data[0]["date"]
    
    return {
        "code": code,
        "name": name,
        "category": category,
        "latest_nav": latest_nav,
        "date": latest_date,
        "return_1y": calculate_cagr(data, 1),
        "return_3y": calculate_cagr(data, 3),
        "return_5y": calculate_cagr(data, 5)
    }

def update_cache_background():
    global MF_CACHE
    funds_data = []
    # Fetch suggestions sequentially in background
    for fund in TOP_FUNDS:
        perf = get_fund_performance(fund["code"], fund["name"], fund["category"])
        if perf:
            funds_data.append(perf)
            
    # Sort by 3-year return descending
    funds_data.sort(key=lambda x: x["return_3y"] or 0, reverse=True)
    
    with MF_CACHE_LOCK:
        MF_CACHE["suggestions"] = funds_data
        MF_CACHE["last_updated"] = datetime.now()

@app.route('/')
def index():
    return send_from_directory('templates', 'index.html')

@app.route('/static/<path:path>')
def send_static(path):
    return send_from_directory('static', path)

@app.route('/api/calculate', methods=['POST'])
def calculate():
    try:
        data = request.get_json() or {}
        
        item_cost = float(data.get('item_cost', 0))
        loan_interest_rate_annual = float(data.get('loan_interest_rate', 0))
        mutual_fund_return_annual = float(data.get('mutual_fund_return', 0))
        tenure_months = int(data.get('tenure_months', 1))
        down_payment = float(data.get('down_payment', 0))
        
        if item_cost <= 0 or tenure_months <= 0:
            return jsonify({'error': 'Item cost and tenure must be positive values.'}), 400
            
        principal_loan = max(0.0, item_cost - down_payment)
        
        r = (loan_interest_rate_annual / 12.0) / 100.0
        i = (mutual_fund_return_annual / 12.0) / 100.0
        
        if principal_loan == 0:
            emi = 0.0
        elif r == 0:
            emi = principal_loan / tenure_months
        else:
            emi = principal_loan * (r * ((1 + r) ** tenure_months)) / (((1 + r) ** tenure_months) - 1)
            
        loan_balance = principal_loan
        investment_balance = principal_loan
        
        months = []
        cumulative_emi = 0.0
        cumulative_interest_earned = 0.0
        cumulative_loan_interest_paid = 0.0
        
        months.append({
            'month': 0,
            'loan_balance': round(loan_balance, 2),
            'investment_balance': round(investment_balance, 2),
            'interest_earned': 0.0,
            'loan_interest_paid': 0.0,
            'emi_paid': 0.0,
            'cumulative_emi': 0.0
        })
        
        for m in range(1, tenure_months + 1):
            if loan_balance > 0:
                interest_paid = loan_balance * r
                cumulative_loan_interest_paid += interest_paid
                actual_emi = min(emi, loan_balance + interest_paid)
                loan_balance = (loan_balance + interest_paid) - actual_emi
            else:
                interest_paid = 0.0
                actual_emi = 0.0
                
            cumulative_emi += actual_emi
            
            if investment_balance > 0:
                interest_earned = investment_balance * i
                cumulative_interest_earned += interest_earned
                investment_balance = (investment_balance + interest_earned) - actual_emi
            else:
                interest_earned = 0.0
                investment_balance -= actual_emi
                
            months.append({
                'month': m,
                'loan_balance': round(max(0.0, loan_balance), 2),
                'investment_balance': round(investment_balance, 2),
                'interest_earned': round(interest_earned, 2),
                'loan_interest_paid': round(interest_paid, 2),
                'emi_paid': round(actual_emi, 2),
                'cumulative_emi': round(cumulative_emi, 2)
            })
            
        final_balance = investment_balance
        net_result = round(final_balance, 2)
        verdict = "Profit" if net_result > 0 else "Loss"
        
        if r > 0:
            subvention_factor = (((1 + r) ** tenure_months) - 1) / (r * ((1 + r) ** tenure_months))
            retail_no_cost_principal = (item_cost / tenure_months) * subvention_factor
            retail_discount = item_cost - retail_no_cost_principal
        else:
            retail_no_cost_principal = item_cost
            retail_discount = 0.0
            
        return jsonify({
            'emi': round(emi, 2),
            'total_emi_paid': round(cumulative_emi, 2),
            'total_loan_interest_paid': round(cumulative_loan_interest_paid, 2),
            'total_interest_earned': round(cumulative_interest_earned, 2),
            'final_investment_balance': round(final_balance, 2),
            'net_result': net_result,
            'verdict': verdict,
            'no_cost_emi_details': {
                'discounted_principal': round(retail_no_cost_principal, 2),
                'upfront_discount': round(retail_discount, 2),
                'implied_interest_annual': round(loan_interest_rate_annual, 2)
            },
            'months': months
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/api/mf/search', methods=['GET'])
def search_mf():
    query = request.args.get('q', '')
    if not query:
        return jsonify([])
    
    encoded_query = urllib.parse.quote(query)
    url = f"https://api.mfapi.in/mf/search?q={encoded_query}"
    results = fetch_json(url) or []
    return jsonify(results[:15]) # Limit to top 15 matches

@app.route('/api/mf/details/<scheme_code>', methods=['GET'])
def details_mf(scheme_code):
    perf = get_fund_performance(scheme_code, "Mutual Fund Scheme", "General")
    if not perf:
        return jsonify({"error": "Failed to fetch details for this mutual fund."}), 400
    return jsonify(perf)

@app.route('/api/mf/suggestions', methods=['GET'])
def suggestions_mf():
    need_update = False
    with MF_CACHE_LOCK:
        if not MF_CACHE["suggestions"] or not MF_CACHE["last_updated"] or (datetime.now() - MF_CACHE["last_updated"]) > timedelta(hours=12):
            need_update = True
            
    if need_update:
        # Run update in a separate thread so we don't block
        threading.Thread(target=update_cache_background).start()
        
    # Return what we have (even if stale) or trigger a fast fallback if empty
    with MF_CACHE_LOCK:
        if MF_CACHE["suggestions"]:
            return jsonify(MF_CACHE["suggestions"])
            
    # If cache is completely empty, fetch synchronously just for the first time
    update_cache_background()
    with MF_CACHE_LOCK:
        return jsonify(MF_CACHE["suggestions"] or [])

if __name__ == '__main__':
    app.run(debug=True, port=5001)
