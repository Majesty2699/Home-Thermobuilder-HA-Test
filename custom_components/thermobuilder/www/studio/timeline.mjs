/* Kompatibler Einstieg: bestehende Studio-Aufrufer bleiben unverändert. */
export {DAY_MS,MAX_GAP_MS,TIMELINE_SPANS,normalisiereArchiv as normalizeHistory,messungZumZeitpunkt as sampleAt,sichtbarerZeitraum as timelineWindow} from './model/archiv/zeitaufnahme.mjs?v=1.1.68';
export {createTimeline} from './view/zeitleiste/zeitleiste-anzeige.mjs?v=1.1.68';
