// Table 2 of MobilizeAnything.pdf, in legend order.
export const suites = {
  Easy: [
    ['Door E1', 100.00, 83.33, 66.67],
    ['Assembly Line E1', 100.00, 0.00, 0.00],
    ['Counter Wiping E1', 94.44, 55.56, 94.44],
    ['Wall Drilling E1', 100.00, 55.56, 100.00],
    ['Laboratory E1', 100.00, 100.00, 66.67],
    ['Machine Tending E1', 100.00, 26.67, 40.00],
    ['Server Rack E1', 66.67, 41.67, 16.67],
    ['Server Rack E2', 73.33, 40.00, 20.00],
    ['Two Chambers E1', 100.00, 0.00, 100.00],
  ],
  Medium: [
    ['Bar Counter M1', 23.81, 0.00, 4.76],
    ['Parallel Shelves M1', 66.67, 33.33, 40.00],
    ['Parallel Shelves M2', 60.00, 0.00, 0.00],
    ['Laboratory M2', 22.22, 33.33, 27.78],
    ['Machine Tending M2', 13.33, 0.00, 0.00],
    ['Two Chambers M2', 100.00, 0.00, 100.00],
  ],
  Hard: [
    ['Parallel Shelves H3', 0.00, 0.00, 0.00],
    ['Laboratory H3', 20.00, 26.67, 13.33],
    ['Machine Tending H3', 0.00, 0.00, 0.00],
    ['Server Rack H3', 66.67, 0.00, 33.33],
    ['Two Chambers H3', 0.00, 0.00, 0.00],
  ],
};

// Matched, suite-weighted evaluation from the December 2 results snapshot.
// Rows are Modular RDUA and Adaptive Franka RUA. Columns are GPT-6.1 and GPT-6.2.
export const modelRates = {
  Hard: [[17.33333333, 59.42857143], [9.333333333, 25.33333333]],
  Medium: [[47.67195767, 74.6031746], [30.42328042, 30.18518519]],
  Easy: [[92.71604938, 100], [56.04938272, 64.81481481]],
  Overall: [[60.35714286, 82.23809524], [36.68253968, 44.55555556]],
};
