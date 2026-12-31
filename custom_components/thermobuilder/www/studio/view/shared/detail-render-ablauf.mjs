/** The scene is independent of the detail stack; render expensive dashboards
 * and bindings only when actually visible. The radiator picker stays available. */
export function zeichneStudioDetailbereiche({sichtbar,heizkoerperAktiv,dashboardZeichnen,heizkoerperZeichnen,zuordnungenZeichnen}){
 if(sichtbar&&!heizkoerperAktiv)dashboardZeichnen();
 heizkoerperZeichnen(sichtbar);
 if(sichtbar)zuordnungenZeichnen();
}
