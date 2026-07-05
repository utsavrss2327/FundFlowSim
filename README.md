# FundFlowSim ⚡

**FundFlowSim** is a high-fidelity personal finance simulator designed to answer a common consumer dilemma: **"If I have the cash to buy an expensive item outright, should I pay in full, or should I take a loan, invest my cash, and pay the monthly installments from the investment returns?"**

The application performs a month-by-month financial simulation of standard loan amortization against compounding investment returns (funded via a Systematic Withdrawal Plan - SWP).

---

## 🚀 Key Features

*   **Dual-Computation Engine**: Simultaneously simulates monthly loan amortization (EMI payouts) alongside compounding mutual fund growth (SWP withdrawals).
*   **Real-Time Mutual Fund NAV**: Integrated with the public Indian Mutual Funds API (via `MFapi.in`) to fetch live NAV values and calculate actual **1-Year, 3-Year, and 5-Year CAGR returns** on the fly.
*   **"No-Cost EMI" subvention Analyzer**: Dissects standard retail 0% interest EMIs to expose the hidden retailer discount and prove how much "free money" you generate by staying invested.
*   **Interactive Projections**: Powered by **Chart.js** to visually plot the shrinking loan balance against the compounding investment balance.
*   **Month-by-Month Ledger**: Highly-readable breakdown highlighting exact cash flows (red monthly outflows vs. green interest earnings).
*   **Responsive Dark/Light UI**: Glassmorphic UI styled with CSS variables and modern layout methods.

---

## 🛠️ Tech Stack

*   **Backend**: Python, Flask (micro-framework for lightweight mathematical execution)
*   **Frontend**: Semantic HTML5, Vanilla CSS3 (Glassmorphism, custom light/dark color tokens), Vanilla JS (ES6)
*   **Data Visualization**: Chart.js
*   **Data Source**: AMFI India NAV feed (via `MFapi.in`)

---

## 💻 Running Locally

### 1. Clone the repository
```bash
git clone https://github.com/utsavrss2327/FundFlowSim.git
cd FundFlowSim
```

### 2. Run the application
Start the Flask dev server (no complex dependencies or database migrations required):
```bash
python3 app.py
```

### 3. Open in Browser
Visit the interactive dashboard at:
**[http://127.0.0.1:5001](http://127.0.0.1:5001)**

---

## 📊 Mathematical Formulas Used

### 1. Loan Equated Monthly Installment (EMI)
$$EMI = P \times \frac{r(1+r)^n}{(1+r)^n - 1}$$
*Where $P$ is the principal loan amount, $r$ is the monthly interest rate, and $n$ is the tenure in months.*

### 2. Compound Annual Growth Rate (CAGR)
$$CAGR = \left( \frac{NAV_{latest}}{NAV_{past}} \right)^{\frac{1}{\text{Years}}} - 1$$
*Used to calculate actual annualized returns from live mutual fund NAV data.*
