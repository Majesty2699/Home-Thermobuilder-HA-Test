# Thermal validation: scope and implementation audit

Status 29.12.2026: work plan, not a conformity certificate. Public catalogue records identify scope and editions; complete normative text and all national parameters have not been independently verified. Existing calculations are engineering estimates.

## Primary references
- [DIN EN 12831-1:2017-09](https://www.dinmedia.de/de/norm/din-en-12831-1/261292587): space heating load. [DIN/TS 12831-1:2020-04](https://www.dinmedia.de/de/vornorm/din-ts-12831-1/316645651): German supplements. [prEN 12831-1:2025 / June 2025](https://www.dinmedia.de/de/norm-entwurf/din-en-12831-1/390800689) is listed as a draft, not used as a final standard.
- [DIN EN ISO 6946:2018-03](https://www.dinmedia.de/de/norm/din-en-iso-6946/255315365): opaque elements, thermal resistance and U-values. Check listed corrigendum; excludes ground, windows/doors and curtain walls.
- [DIN EN ISO 10077-1:2020-10](https://www.dinmedia.de/de/norm/din-en-iso-10077-1/325821586): window and door U-value calculation; verify applicability to each facade.
- [DIN EN ISO 13789:2018-04](https://www.dinmedia.de/de/norm/din-en-iso-13789/259116312): transmission and ventilation heat transfer coefficients. Check national requirements. Ground contact, linear thermal bridges and radiator reference output require separate applicable references.

## Initial code audit and implementation priorities
- Shared calculation in core.js (calc) and HA model.py uses area, U and temperature differences, detailed fields and ventilation options. Distinguish room net transmission/ventilation from heater design capacity; never require radiator nominal output for room load.
- geometryOnly currently blocks all rooms, even after individual input. Zero-valued import placeholders, default wall U-values and unconfirmed reference temperatures must not accidentally release results. Introduce explicit review per room, effective boundary elements and ventilation, invalidation on later edits and clear reasons.
- Check reciprocal shared-wall areas, opposite signed heat exchange, no duplicate openings or hidden fallback U. Preserve clear CAD dimensions; verify thermal reference-area convention and conversion separately.
- Verify required infiltration, minimum air volume, supply/exhaust imbalance, heat recovery and national design temperatures. Never silently substitute live weather for design.
- Review thermal bridges, ground coupling, adjacent heated/unheated zones, correction factors and intermittent reheating. Unsupported methods remain visibly unsupported instead of claimed compliant.
- Current room loads clamp negative net values to zero. Building design load needs its own documented balance method rather than blindly adding independent room loads.
- Traceable input status: measured, manufacturer data, calculated from explicit material layers, user estimate, missing/unverified. Display source and uncertainty separately from live states.

## Acceptance gates
1. Analytic synthetic single-room reference with separately known wall, opening, floor/ceiling, ventilation losses; exact breakdown and unit checks in JS/Python.
2. Adjacent rooms with unequal temperatures, shared wall/door and known boundaries; reciprocal surface areas and equal/opposite exchange, zero at equal temperature. No double-counting.
3. Invalid/missing U, air data, geometry, non-finite value, contradictory wall/door, unreviewed temperature and invalid model after edit produce explicit blocked state, not zero or hidden estimate. A complete room can calculate independently; total remains blocked until all required rooms and aggregation are valid.
4. Mixed panel/glass/frame facade and edge terms, no overlapping panes; area sum equals opening area. Distinguish physical hinge/contact from thermal result.
5. Design / current / HA live distinctly labelled. Room calculation independent of installed heater size; coverage only when both values available.
6. Cross-runtime agreement, deterministic synthetic tests, explicit format approval/cancel, room lock, reload/save round trip, HA and local UI regression tests. Record tolerances; round display, not intermediate calculations.
7. Only claim conformity for a fully documented, independently verified implementation using the applicable complete standard edition and test cases.
