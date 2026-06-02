/* ============================================================
   APIT Payslip Calculator — JavaScript
   Tax Table No. 01 | Sri Lanka Inland Revenue
   ============================================================ */

'use strict';

// ── State ──────────────────────────────────────────────────
let earningRows    = [];
let deductionRows  = [];
let earningCounter = 0;
let deductionCounter = 0;

// Active slab index (0-based, -1 = no tax)
let activeSlabIndex = -1;

// ── Helpers ───────────────────────────────────────────────
/**
 * Format a number as Sri Lankan Rupees.
 * @param {number} n
 * @returns {string}
 */
function formatRs(n) {
  return 'Rs. ' + Math.round(n).toLocaleString('en-IN');
}

/**
 * Safely read a numeric input value.
 * @param {string} id - element id
 * @returns {number}
 */
function numVal(id) {
  const el = document.getElementById(id);
  return el ? parseFloat(el.value) || 0 : 0;
}

/**
 * Safely read a text input value.
 * @param {string} id - element id
 * @returns {string}
 */
function strVal(id) {
  const el = document.getElementById(id);
  return el ? el.value.trim() : '';
}

// ── APIT Calculation (Tax Table No. 01) ──────────────────
/**
 * Calculate monthly APIT based on total regular employment income.
 * Personal relief of Rs. 150,000 is already embedded in the formulas.
 *
 * @param {number} salary - total monthly earnings (TE)
 * @returns {{ tax: number, formula: string, slab: string, slabIndex: number }}
 */
function calculateAPIT(salary) {
  if (salary <= 150_000) {
    return { tax: 0, formula: 'No tax — below relief threshold', slab: 'Relief', slabIndex: 0 };
  }
  if (salary <= 233_333) {
    return {
      tax: Math.max(0, salary * 0.06 - 9_000),
      formula: `(${formatRs(salary)} × 6%) − Rs. 9,000`,
      slab: 'Slab 2 — 6%',
      slabIndex: 1
    };
  }
  if (salary <= 275_000) {
    return {
      tax: Math.max(0, salary * 0.18 - 37_000),
      formula: `(${formatRs(salary)} × 18%) − Rs. 37,000`,
      slab: 'Slab 3 — 18%',
      slabIndex: 2
    };
  }
  if (salary <= 316_667) {
    return {
      tax: Math.max(0, salary * 0.24 - 53_500),
      formula: `(${formatRs(salary)} × 24%) − Rs. 53,500`,
      slab: 'Slab 4 — 24%',
      slabIndex: 3
    };
  }
  if (salary <= 358_333) {
    return {
      tax: Math.max(0, salary * 0.30 - 72_500),
      formula: `(${formatRs(salary)} × 30%) − Rs. 72,500`,
      slab: 'Slab 5 — 30%',
      slabIndex: 4
    };
  }
  return {
    tax: Math.max(0, salary * 0.36 - 94_000),
    formula: `(${formatRs(salary)} × 36%) − Rs. 94,000`,
    slab: 'Slab 6 — 36%',
    slabIndex: 5
  };
}

// ── DOM Helpers ───────────────────────────────────────────
function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function setHTML(id, html) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = html;
}

/**
 * Highlight the active slab row in the slab reference table.
 * @param {number} slabIndex
 */
function highlightSlab(slabIndex) {
  const rows = document.querySelectorAll('.slab-table tr[data-slab]');
  rows.forEach((row, i) => {
    row.classList.toggle('active-slab', i === slabIndex);
    const badge = row.querySelector('.slab-badge');
    if (badge) badge.style.display = i === slabIndex ? 'inline-block' : 'none';
  });
}

// ── Dynamic Row Management ────────────────────────────────
/**
 * Add a dynamic earning allowance row.
 */
function addEarningRow() {
  const id  = 'er' + earningCounter++;
  earningRows.push({ id });

  const container = document.getElementById('extra-earnings');
  const div = document.createElement('div');
  div.className = 'dynamic-row';
  div.id = 'row-' + id;
  div.innerHTML = `
    <div class="field">
      <label>Allowance label</label>
      <input class="name-input" type="text" id="lbl-${id}" placeholder="e.g. Medical allowance" oninput="calculate()">
    </div>
    <div class="field">
      <label>Amount</label>
      <div class="prefix-input">
        <span class="prefix">Rs.</span>
        <input type="number" id="amt-${id}" value="0" min="0" step="1000" oninput="calculate()">
      </div>
    </div>
    <button class="remove-btn" title="Remove" onclick="removeEarningRow('${id}')">✕</button>
  `;
  container.appendChild(div);
  calculate();
}

/**
 * Remove a dynamic earning row by id.
 * @param {string} id
 */
function removeEarningRow(id) {
  const el = document.getElementById('row-' + id);
  if (el) el.remove();
  earningRows = earningRows.filter(r => r.id !== id);
  calculate();
}

/**
 * Add a dynamic deduction row.
 */
function addDeductionRow() {
  const id  = 'dr' + deductionCounter++;
  deductionRows.push({ id });

  const container = document.getElementById('extra-deductions');
  const div = document.createElement('div');
  div.className = 'dynamic-row';
  div.id = 'row-' + id;
  div.innerHTML = `
    <div class="field">
      <label>Deduction label</label>
      <input class="name-input" type="text" id="lbl-${id}" placeholder="e.g. Loan recovery" oninput="calculate()">
    </div>
    <div class="field">
      <label>Amount</label>
      <div class="prefix-input">
        <span class="prefix">Rs.</span>
        <input type="number" id="amt-${id}" value="0" min="0" step="1000" oninput="calculate()">
      </div>
    </div>
    <button class="remove-btn" title="Remove" onclick="removeDeductionRow('${id}')">✕</button>
  `;
  container.appendChild(div);
  calculate();
}

/**
 * Remove a dynamic deduction row by id.
 * @param {string} id
 */
function removeDeductionRow(id) {
  const el = document.getElementById('row-' + id);
  if (el) el.remove();
  deductionRows = deductionRows.filter(r => r.id !== id);
  calculate();
}

// ── Core Calculation ──────────────────────────────────────
/**
 * Run the full payslip calculation and update the DOM.
 */
function calculate() {
  // --- Inputs ---
  const basic   = numVal('basic');
  const vehicle = numVal('vehicle');
  const stamp   = numVal('stamp');
  const welfare = numVal('welfare');

  // Extra earnings
  let extraEarnings = 0;
  earningRows.forEach(r => {
    extraEarnings += numVal('amt-' + r.id);
  });

  // Extra deductions
  let extraDeductions = 0;
  deductionRows.forEach(r => {
    extraDeductions += numVal('amt-' + r.id);
  });

  // --- Totals ---
  const te   = basic + vehicle + extraEarnings;   // Total earnings
  const epf8 = basic * 0.08;                       // Employee EPF 8%

  const { tax, formula, slab, slabIndex } = calculateAPIT(te);

  const td  = epf8 + tax + stamp + welfare + extraDeductions;   // Total deductions
  const net = te - td;                                           // Net salary

  // Cost to company
  const epf12     = basic * 0.12;
  const etf3      = basic * 0.03;
  const totalCost = te + epf12 + etf3;

  // --- Summary Metrics ---
  setText('s-te',  formatRs(te));
  setText('s-td',  formatRs(td));
  setText('s-net', formatRs(net));

  // --- Payslip: Earnings ---
  setText('p-basic',   formatRs(basic));
  setText('p-vehicle', formatRs(vehicle));
  setText('p-te',      formatRs(te));

  // Extra earnings rows in breakdown
  let extraEarningsHTML = '';
  earningRows.forEach(r => {
    const label = strVal('lbl-' + r.id) || 'Allowance';
    const amt   = numVal('amt-' + r.id);
    extraEarningsHTML += `
      <tr>
        <td class="lbl">${label}</td>
        <td class="amt">${formatRs(amt)}</td>
      </tr>`;
  });
  setHTML('p-extra-earnings', extraEarningsHTML);

  // --- Payslip: Deductions ---
  setText('p-epf',          '− ' + formatRs(epf8));
  setText('p-apit',         tax === 0 ? 'Rs. 0' : '− ' + formatRs(tax));
  setText('p-apit-formula', formula + ' [' + slab + ']');
  setText('p-stamp',        '− ' + formatRs(stamp));
  setText('p-welfare',      '− ' + formatRs(welfare));
  setText('p-td',           '− ' + formatRs(td));
  setText('p-net',          formatRs(net));

  // Extra deduction rows in breakdown
  let extraDeductionsHTML = '';
  deductionRows.forEach(r => {
    const label = strVal('lbl-' + r.id) || 'Deduction';
    const amt   = numVal('amt-' + r.id);
    extraDeductionsHTML += `
      <tr>
        <td class="lbl">${label}</td>
        <td class="amt neg">− ${formatRs(amt)}</td>
      </tr>`;
  });
  setHTML('p-extra-deductions', extraDeductionsHTML);

  // --- Cost to Company ---
  setText('c-epf12',    formatRs(epf12));
  setText('c-etf3',     formatRs(etf3));
  setText('c-te',       formatRs(te));
  setText('c-total',    formatRs(totalCost));

  // --- Slab Highlight ---
  highlightSlab(slabIndex);
}

// ── Init ──────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  calculate();
});
