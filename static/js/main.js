document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const themeToggle = document.getElementById('theme-toggle');
    const form = document.getElementById('calculator-form');
    const toggleLedgerBtn = document.getElementById('toggle-ledger');
    const ledgerContainer = document.getElementById('ledger-table-container');
    const ledgerBody = document.getElementById('ledger-body');
    const presetButtons = document.querySelectorAll('.preset-btn');
    
    // Result Fields
    const emiVal = document.getElementById('emi-val');
    const totalPaidVal = document.getElementById('total-paid-val');
    const returnsEarnedVal = document.getElementById('returns-earned-val');
    const finalBalanceVal = document.getElementById('final-balance-val');
    const verdictBanner = document.getElementById('verdict-banner');
    const verdictDescription = document.getElementById('verdict-description');
    const netProfitVal = document.getElementById('net-profit-val');
    
    // No-Cost EMI Fields
    const ncDiscount = document.getElementById('nc-discount');
    const ncPrincipal = document.getElementById('nc-principal');
    const ncDiscountS1 = document.getElementById('nc-discount-s1');
    const ncPrincipalS2 = document.getElementById('nc-principal-s2');
    const ncRateS3 = document.getElementById('nc-rate-s3');
    
    // Chart reference
    let balanceChart = null;

    // Presets data
    const presets = {
        iphone: {
            cost: 130000,
            down_payment: 0,
            loan_rate: 15,
            mf_return: 15,
            tenure: 12
        },
        laptop: {
            cost: 250000,
            down_payment: 50000,
            loan_rate: 11.5,
            mf_return: 16,
            tenure: 24
        },
        car: {
            cost: 1500000,
            down_payment: 300000,
            loan_rate: 8.75,
            mf_return: 14.5,
            tenure: 60
        }
    };

    // 1. Dark/Light Theme Switching
    const savedTheme = localStorage.getItem('theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);

    themeToggle.addEventListener('click', () => {
        const currentTheme = document.documentElement.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        updateChartTheme();
    });

    // 2. Preset Selection
    presetButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const pName = btn.getAttribute('data-preset');
            if (presets[pName]) {
                const data = presets[pName];
                document.getElementById('item_cost').value = data.cost;
                document.getElementById('down_payment').value = data.down_payment;
                document.getElementById('loan_interest_rate').value = data.loan_rate;
                document.getElementById('mutual_fund_return').value = data.mf_return;
                document.getElementById('tenure_months').value = data.tenure;
                
                // Automatically run calculation
                triggerCalculation();
            }
        });
    });

    // 3. Toggle Detailed Ledger Table
    toggleLedgerBtn.addEventListener('click', () => {
        const isHidden = ledgerContainer.classList.contains('hidden');
        if (isHidden) {
            ledgerContainer.classList.remove('hidden');
            toggleLedgerBtn.textContent = 'Hide Detailed Table';
        } else {
            ledgerContainer.classList.add('hidden');
            toggleLedgerBtn.textContent = 'Show Detailed Table';
        }
    });

    // 4. Form Submit & Calculation
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        triggerCalculation();
    });

    function triggerCalculation() {
        const payload = {
            item_cost: parseFloat(document.getElementById('item_cost').value),
            down_payment: parseFloat(document.getElementById('down_payment').value) || 0,
            loan_interest_rate: parseFloat(document.getElementById('loan_interest_rate').value),
            mutual_fund_return: parseFloat(document.getElementById('mutual_fund_return').value),
            tenure_months: parseInt(document.getElementById('tenure_months').value)
        };

        fetch('/api/calculate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        })
        .then(res => {
            if (!res.ok) {
                return res.json().then(err => { throw new Error(err.error || 'Server error'); });
            }
            return res.json();
        })
        .then(data => {
            updateDashboard(data);
        })
        .catch(err => {
            alert('Error: ' + err.message);
        });
    }

    // 5. Update UI Dashboard Elements
    function updateDashboard(data) {
        // Format as Indian Rupee (INR)
        const formatCurrency = (val) => {
            return new Intl.NumberFormat('en-IN', {
                style: 'currency',
                currency: 'INR',
                maximumFractionDigits: 0
            }).format(val);
        };

        // Standard Metrics
        emiVal.textContent = formatCurrency(data.emi);
        totalPaidVal.textContent = formatCurrency(data.total_emi_paid);
        returnsEarnedVal.textContent = formatCurrency(data.total_interest_earned);
        
        const finalBal = data.final_investment_balance;
        finalBalanceVal.textContent = formatCurrency(finalBal);
        if (finalBal >= 0) {
            finalBalanceVal.className = 'metric-value positive';
        } else {
            finalBalanceVal.className = 'metric-value negative';
        }

        // Verdict Alert Card
        if (data.verdict === 'Profit') {
            verdictBanner.className = 'verdict-banner success';
            verdictBanner.querySelector('.verdict-icon').textContent = '🎉';
            verdictBanner.querySelector('h3').textContent = 'Smart Decision!';
            verdictDescription.innerHTML = `By choosing to invest your cash and paying EMIs, you generate a net arbitrage profit of <strong id="net-profit-val">${formatCurrency(data.net_result)}</strong> after paying off the loan.`;
        } else {
            verdictBanner.className = 'verdict-banner error';
            verdictBanner.querySelector('.verdict-icon').textContent = '⚠️';
            verdictBanner.querySelector('h3').textContent = 'Cash Upfront is Better';
            verdictDescription.innerHTML = `Taking a loan results in a net loss of <strong id="net-profit-val" class="negative">${formatCurrency(Math.abs(data.net_result))}</strong> compared to paying in full, due to high loan interest.`;
        }

        // No-Cost EMI values
        ncDiscount.textContent = formatCurrency(data.no_cost_emi_details.upfront_discount);
        ncPrincipal.textContent = formatCurrency(data.no_cost_emi_details.discounted_principal);
        ncDiscountS1.textContent = formatCurrency(data.no_cost_emi_details.upfront_discount);
        ncPrincipalS2.textContent = formatCurrency(data.no_cost_emi_details.discounted_principal);
        ncRateS3.textContent = `${data.no_cost_emi_details.implied_interest_annual}% p.a.`;

        // Render detailed ledger table
        renderLedger(data.months, formatCurrency);

        // Render Chart
        renderChart(data.months);
    }

    // 6. Detailed Table Render
    function renderLedger(months, formatCurrency) {
        ledgerBody.innerHTML = '';
        months.forEach(m => {
            const tr = document.createElement('tr');
            
            const isDeficit = m.investment_balance < 0;
            const balanceClass = isDeficit ? 'negative' : 'positive';
            
            const outflowStr = m.month === 0 ? '-' : `<span class="negative">- ${formatCurrency(m.emi_paid)}</span>`;
            const earningsStr = m.month === 0 ? '-' : `<span class="positive">+ ${formatCurrency(m.interest_earned)}</span>`;
            
            tr.innerHTML = `
                <td>Month ${m.month}</td>
                <td>${outflowStr}</td>
                <td>${formatCurrency(m.loan_balance)}</td>
                <td>${earningsStr}</td>
                <td class="${balanceClass}">${formatCurrency(m.investment_balance)}</td>
            `;
            ledgerBody.appendChild(tr);
        });
    }

    // 7. Render Chart.js
    function renderChart(months) {
        const labels = months.map(m => `M${m.month}`);
        const loanData = months.map(m => m.loan_balance);
        const invData = months.map(m => m.investment_balance);
        
        // Destruct existing chart if any
        if (balanceChart) {
            balanceChart.destroy();
        }

        const isLight = document.documentElement.getAttribute('data-theme') === 'light';
        const gridColor = isLight ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.05)';
        const textColor = isLight ? '#475569' : '#94a3b8';

        const ctx = document.getElementById('balanceChart').getContext('2d');
        balanceChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Loan Balance',
                        data: loanData,
                        borderColor: '#ef4444',
                        backgroundColor: 'rgba(239, 68, 68, 0.1)',
                        borderWidth: 2,
                        tension: 0.3,
                        pointRadius: 2,
                        fill: true
                    },
                    {
                        label: 'Mutual Fund Balance (SWP)',
                        data: invData,
                        borderColor: '#10b981',
                        backgroundColor: 'rgba(16, 185, 129, 0.1)',
                        borderWidth: 3,
                        tension: 0.3,
                        pointRadius: 2,
                        fill: true
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top',
                        labels: {
                            color: textColor,
                            font: { family: 'Plus Jakarta Sans', weight: '600' }
                        }
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false,
                        backgroundColor: isLight ? 'rgba(255,255,255,0.95)' : 'rgba(15,23,42,0.95)',
                        titleColor: isLight ? '#0f172a' : '#f8fafc',
                        bodyColor: isLight ? '#334155' : '#cbd5e1',
                        borderColor: 'rgba(255, 255, 255, 0.1)',
                        borderWidth: 1
                    }
                },
                scales: {
                    x: {
                        grid: { color: gridColor },
                        ticks: { color: textColor }
                    },
                    y: {
                        grid: { color: gridColor },
                        ticks: {
                            color: textColor,
                            callback: function(value) {
                                return '₹' + value.toLocaleString('en-IN');
                            }
                        }
                    }
                }
            }
        });
    }

    function updateChartTheme() {
        if (balanceChart) {
            const isLight = document.documentElement.getAttribute('data-theme') === 'light';
            const gridColor = isLight ? 'rgba(0, 0, 0, 0.05)' : 'rgba(255, 255, 255, 0.05)';
            const textColor = isLight ? '#475569' : '#94a3b8';
            
            balanceChart.options.scales.x.grid.color = gridColor;
            balanceChart.options.scales.x.ticks.color = textColor;
            balanceChart.options.scales.y.grid.color = gridColor;
            balanceChart.options.scales.y.ticks.color = textColor;
            balanceChart.options.plugins.legend.labels.color = textColor;
            balanceChart.update();
        }
    }

    // === MUTUAL FUNDS INTEGRATION ===
    const suggestionsList = document.getElementById('mf-suggestions-list');
    const searchInput = document.getElementById('mf-search-input');
    const searchBtn = document.getElementById('mf-search-btn');
    const searchResults = document.getElementById('mf-search-results');

    // Fetch and render curated suggestions
    function loadSuggestions() {
        fetch('/api/mf/suggestions')
            .then(res => res.json())
            .then(data => {
                suggestionsList.innerHTML = '';
                if (data.length === 0) {
                    suggestionsList.innerHTML = '<div class="loading-spinner">No suggestions available.</div>';
                    return;
                }
                data.forEach(fund => {
                    suggestionsList.appendChild(createFundCard(fund));
                });
            })
            .catch(err => {
                suggestionsList.innerHTML = `<div class="loading-spinner">Failed to load suggestions: ${err.message}</div>`;
            });
    }

    // Helper to format return values
    function formatReturn(val) {
        if (val === null || val === undefined) return 'N/A';
        return `${val}%`;
    }

    // Create a Fund Card element
    function createFundCard(fund) {
        const card = document.createElement('div');
        card.className = 'mf-card';
        
        // Use 3Y return as target rate for the apply button, fallback to 1Y
        const targetRate = fund.return_3y !== null ? fund.return_3y : fund.return_1y;
        
        card.innerHTML = `
            <div class="mf-card-header">
                <span class="mf-name">${fund.name}</span>
                <span class="mf-cat">${fund.category}</span>
            </div>
            <div class="mf-nav-info">
                <span>Latest NAV: <strong>₹${fund.latest_nav}</strong></span>
                <span>As of: ${fund.date}</span>
            </div>
            <div class="mf-returns-row">
                <div class="mf-return-badge">
                    <span class="mf-return-label">1Y Return</span>
                    <span class="mf-return-val ${fund.return_1y >= 0 ? 'positive' : 'negative'}">${formatReturn(fund.return_1y)}</span>
                </div>
                <div class="mf-return-badge">
                    <span class="mf-return-label">3Y Return</span>
                    <span class="mf-return-val ${fund.return_3y >= 0 ? 'positive' : 'negative'}">${formatReturn(fund.return_3y)}</span>
                </div>
                <div class="mf-return-badge">
                    <span class="mf-return-label">5Y Return</span>
                    <span class="mf-return-val ${fund.return_5y >= 0 ? 'positive' : 'negative'}">${formatReturn(fund.return_5y)}</span>
                </div>
            </div>
            <button class="apply-return-btn" data-rate="${targetRate}">Apply ${targetRate}% Return</button>
        `;
        
        // Add apply action
        card.querySelector('.apply-return-btn').addEventListener('click', () => {
            document.getElementById('mutual_fund_return').value = targetRate;
            triggerCalculation();
            // Scroll back up to the form
            document.querySelector('.input-panel').scrollIntoView({ behavior: 'smooth' });
        });
        
        return card;
    }

    // Search action
    function performSearch() {
        const query = searchInput.value.trim();
        if (!query) return;
        
        searchResults.innerHTML = '<div class="loading-spinner">Searching mutual funds...</div>';
        
        fetch(`/api/mf/search?q=${encodeURIComponent(query)}`)
            .then(res => res.json())
            .then(data => {
                searchResults.innerHTML = '';
                if (data.length === 0) {
                    searchResults.innerHTML = '<div class="loading-spinner">No funds found matching search query.</div>';
                    return;
                }
                data.forEach(item => {
                    const card = document.createElement('div');
                    card.className = 'mf-card';
                    card.innerHTML = `
                        <div class="mf-card-header">
                            <span class="mf-name">${item.schemeName}</span>
                            <span class="mf-cat">Code: ${item.schemeCode}</span>
                        </div>
                        <button class="secondary-btn fetch-details-btn" data-code="${item.schemeCode}">Calculate Returns & NAV</button>
                    `;
                    
                    card.querySelector('.fetch-details-btn').addEventListener('click', (e) => {
                        const btn = e.target;
                        const code = btn.getAttribute('data-code');
                        btn.textContent = 'Fetching NAV History...';
                        btn.disabled = true;
                        
                        fetch(`/api/mf/details/${code}`)
                            .then(res => res.json())
                            .then(details => {
                                // Swap content with detailed card content
                                const formattedFund = {
                                    name: item.schemeName,
                                    category: 'NAV Tracker',
                                    latest_nav: details.latest_nav,
                                    date: details.date,
                                    return_1y: details.return_1y,
                                    return_3y: details.return_3y,
                                    return_5y: details.return_5y
                                };
                                const detailedCard = createFundCard(formattedFund);
                                card.replaceWith(detailedCard);
                            })
                            .catch(err => {
                                btn.textContent = 'Failed to load NAV';
                                btn.disabled = false;
                                alert('Error fetching mutual fund details: ' + err.message);
                            });
                    });
                    
                    searchResults.appendChild(card);
                });
            })
            .catch(err => {
                searchResults.innerHTML = `<div class="loading-spinner">Search failed: ${err.message}</div>`;
            });
    }

    searchBtn.addEventListener('click', performSearch);
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') performSearch();
    });

    // Load initial suggestions
    loadSuggestions();

    // Initial calculation on page load
    triggerCalculation();
});
