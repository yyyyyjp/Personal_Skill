# Time-Series and Event-Prediction Design Checks

Apply only to forecasting, temporal detection, or related designs; do not impose them on unrelated disciplines.

- Define the target, forecast origin, available input history, horizon, sampling interval, units, and what information is available at prediction time.
- Define events separately from detection/matching rules. For ramp events, propose an explicit duration and magnitude definition, normalization, onset/offset handling, and event-matching tolerance, marking thresholds as provisional where necessary. Event labels may use future observations; input construction and tuning must not leak future information.
- Specify chronological splits or rolling evaluation. Account for overlapping windows, tuning boundaries, preprocessing fit scope, and serial dependence. Do not select thresholds or horizons from final test results.
- Use task-appropriate simple baselines and a justified stronger reference where feasible, with comparable inputs, horizon, tuning budget, and splits. A new model is optional when the contribution concerns evaluation or reliability.
- Define event-level false alarms/misses, matching and denominators, lead time, and power error separately. State how uncertainty and rare-event support will be assessed; individual overlapping windows are not automatically independent samples.
- For degraded inputs, specify which modality, missingness unit, intensity/duration, train/test setting, mask or imputation treatment, controls, and repeated perturbations where appropriate. Explain how simulated degradation relates to the intended use case.
- Define weather/regime strata using reproducible information and avoid using unavailable future strata for operational model selection. Check per-stratum event support.
- If thresholds, baselines, or data suitability cannot yet be fixed, give candidate settings, a training/validation-only selection protocol, and the dependency that prevents final specification. Never fill these gaps with arbitrary definitive values.


## Keep Supervision, Inference, Tuning, and Evaluation Separate

- Within the training partition, using observed targets to generate labels or loss weights can be legitimate supervised learning. Do not classify all target-dependent training loss construction as leakage.
- At inference, inputs and any weights required to generate predictions must be available at the forecast origin, accounting for publication delays and data revisions. Historical timestamps alone do not prove real-time availability.
- Fit preprocessing and learned thresholds on the appropriate training data; use validation data for design choices. Do not tune using held-out test outcomes.
- After freezing the protocol, use test targets to compute preregistered or fixed evaluation labels and metrics. This is evaluation, not inference leakage.
- Historical-context weights and target-dependent training weights are distinct candidate designs. Compare them fairly rather than declaring one the only legal route. Explicitly specify which weights are needed at training versus inference.

## Independent Evaluation

All compared models must use the same primary evaluation population, masks, denominators, and rules. Do not let each model's learned weights determine its own test score. Custom weighted metrics may supplement fixed external criteria, but must have a common definition and justified use-case relevance. Reporting existing metrics at two levels is not automatically a new evaluation contribution.

## Forecast Semantics and Calendar Time

Distinguish a rolling next-24-hour forecast from a forecast of the next local calendar day at a specified issue time. At a fixed half-hour interval, 24 hours and 48 steps are equivalent horizons, not different research options. A local day may have a different duration due to daylight-saving changes.

Define issue time, target interval, timezone, settlement-period interpretation, publication delay, and input cutoff before constructing samples. Use inspected data and authoritative definitions when available; do not infer target semantics from a column abbreviation alone.

Dropping daylight-saving target days is an optional scope choice, not a complete time-index repair. Inputs, historical same-slot features, and windows crossing a transition still need explicit handling. Preserve temporal identity, record excluded samples, and state the resulting coverage limitation.

## Relative Peaks Versus Absolute Extremes

A day's P90/P95 identifies high points relative to that day. Every low-demand day can also contain such points. Do not equate these labels with globally extreme demand or system risk. Establish whether the question concerns daily shape, daily maximum magnitude/timing, or absolute threshold exceedance. Thresholds, ties, quantile interpolation, peak-time ties and matching tolerances need explicit conventions when consequential.

## Fair Method Comparison

Choose a justified method package rather than conducting a long architecture poll. When assessing a loss mechanism, isolate its effect using the same backbone, splits, inputs, tuning budgets, and common metrics; consider transfer to another backbone if it supports the claim and resources permit. An adaptive mechanism is not inherently novel, and a more complex architecture is not inherently more publishable.
