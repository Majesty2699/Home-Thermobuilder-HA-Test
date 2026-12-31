# HA-Marketplace – automatische Kartenregistrierung und Aktualisierungen

## Für die Testintegration (HA 2026.12.x)

Die native Dashboardkarte wird von ThermoBuilder beim erfolgreichen Laden der Integration über die Frontend-API von Home Assistant automatisch als JavaScript-Modul eingebunden. Das Skript und der Editor erhalten die Versionsnummer aus dem von HA geladenen Integrationsmanifest. Beim Entladen wird genau das zuvor registrierte Modul wieder entfernt. Ein erneutes Öffnen beziehungsweise vollständiges Neuladen des HA-Frontends ist nach Installation oder Aktualisierung erforderlich.

- Kein manueller Eintrag einer Dashboard-Ressource und kein Datei-Upload für native ThermoBuilder-Karten. Seit 1.1.9 bereinigt eine begrenzte Wartungsroutine nach erfolgreicher Registrierung ältere/gleiche native Storage-Ressourcen mit vorheriger Sicherung im privaten Wartungsjournal. Bei YAML, unbekannten URLs und fehlender Sicherung bleibt alles unverändert. Vorhandene manuelle Ressourcen der **nativen** Karte unter `/thermobuilder-assets/native-card.js` können in der Ressourcenverwaltung bewusst entfernt werden, damit die automatisch geladene Version verwendet wird. Andere Kartenressourcen und vorhandene Dashboard-Konfigurationen bleiben unverändert.
- Die manuell exportierte statische Karte ist davon unabhängig. Ihre Datei und Ressourcen-URL müssen weiterhin manuell zusammenpassen; sie enthält das private Modell.
- Das automatisch geladene native JavaScript enthält ausschließlich Code, keine Projektdatei; native Modellabfragen bleiben auf HA-Administratoren beschränkt.

Die Integration muss aus dem autorisierten Test-Repository über **Einstellungen → Marketplace → Aus Link hinzufügen** installiert sein. Marketplace selbst verwaltet Update-Entitäten, Installation und gegebenenfalls Neustart-Hinweise. Bei einem erstmals eingerichteten Integrations-Config-Flow ist in aktuellen HA-Versionen kein Core-Neustart zwingend; beim Aktualisieren oder Entfernen einer bereits geladenen Integration wird der Core-Neustart durch eine Reparaturmeldung angeboten.

Bei einem nicht im öffentlichen Marketplace-Katalog eingetragenen Repository benötigt HA eine verbundene GitHub-Anmeldung zur periodischen Update-Prüfung. HA prüft beim Start und danach alle 48 Stunden; zum sofortigen Prüfen im Marketplace das Repository öffnen und im Menü **Informationen aktualisieren** wählen. Dann werden angebotene Updates unter **Einstellungen → Updates** angezeigt. Katalog-Repositories haben einen eigenen sechs-stündigen Prüfintervall.

Für den ausdrücklich experimentellen Testkanal im Repository-Menü des Marketplace **Vorabversionen einbeziehen** einschalten. Alternativ auf der Marketplace-Geräteseite des Repositorys unter Geräte & Dienste die standardmäßig deaktivierte Vorabversions-Entität aktivieren und einschalten. Über **Andere Version installieren** lässt sich auch eine gelistete Vorabversion auswählen. Update und Neustart erfolgen nur nach bewusster Auswahl; ThermoBuilder führt beides nicht selbständig aus. Vor einem Update oder Neustart die private Planung und HA-Konfiguration sichern.

## Test-Release durch den Entwickler (kein Stable-Release)

1. Einen vollständig geprüften, eingefrorenen HA-Test-Snapshot verwenden. Das öffentliche Test-Repository enthält nur die Integrationsdateien, ihre notwendigen Bibliotheken, `hacs.json` und allgemeine Dokumentation; niemals den privaten Entwicklungsverlauf, Benutzerdaten, Zugangsdaten, Modell-JSON oder echte Sensorzuordnungen veröffentlichen.
2. Die beabsichtigte numerische Versionsnummer in `custom_components/thermobuilder/manifest.json` setzen (zum Beispiel `1.1.8`), generierte Frontend-Artefakte aktualisieren und die zugehörigen Tests ausführen. Die URL-Version im Python-Code wird aus dem HA-Manifest ermittelt; sie muss nicht separat gepflegt werden.
3. Im Test-Repository einen GitHub-Release veröffentlichen und einen **neuen Tag mit exakt derselben Versionsnummer** am geprüften Snapshot anlegen (im Beispiel `1.1.8`, ohne zusätzlichen Präfix). Titel und Beschreibung nennen den experimentellen Stand. **Set as a pre-release** aktivieren. Kein Draft, keine bloße Tag-Erstellung, kein Stable-Release und keine Änderung bestehender Tags. GitHub-Release-Notes mit konkreten Änderungen, bekannten Grenzen, erforderlichen Benutzeraktionen und Neustart-Hinweis ergänzen.
4. Eine veröffentlichte Vorabversion ist für Benutzer mit aktivierten Pre-Releases auswählbar. Ohne Release wird zwar der Standardbranch installiert beziehungsweise überwacht, die von HA angezeigte Version ist jedoch ein Commit-Hash. Die frühere manuell heruntergeladene beziehungsweise als Commit installierte Variante kann über die Marketplace-Versionsauswahl auf die nummerierte Vorabversion wechseln. GitHub-Release-Quellarchive reichen für die Integration aus; ein separates ZIP-Release-Asset oder ein selbst installierender Update-Dienst ist nicht erforderlich.
5. Die HA-Praxisabnahme weiterhin separat durchführen: Versionsauswahl, native Update-Entität, Release Notes, Neustart-Reparatur, Modellpersistenz, korrekte Kartenregistrierung und Admin-Schutz. Kein Stable-Hochstufen ohne ausdrückliche Freigabe und erfolgreiche Prüfung.

Offizielle Quellen (HA Core 2026.12):
- [Marketplace – Installationen aktuell halten](https://www.home-assistant.io/integrations/marketplace/#keeping-installations-up-to-date)
- [Contributor-Dokumentation – Releases und Updates](https://contributors.home-assistant.io/marketplace/guides/releases/)
- [Contributor-Dokumentation – Restarts und Frontend-Code](https://contributors.home-assistant.io/marketplace/guides/integrations/)
- [Core 2026.12.3 – Frontend-API](https://github.com/home-assistant/core/blob/2026.12.3/homeassistant/components/frontend/__init__.py)
- [Core 2026.12.3 – Integrationsmetadaten](https://github.com/home-assistant/core/blob/2026.12.3/homeassistant/loader.py)

## Aktualisierung von Repository-Informationen

Bei über GitHub-Link hinzugefügten eigenen Repositories prüft Home Assistant die GitHub-API beim Start und in der Regel alle 48 Stunden; der öffentliche Marketplace-Katalog wird alle sechs Stunden aktualisiert. Ist die neue Developer-Vorversion bereits in der manuellen Versionsliste sichtbar, aber noch nicht als Update gemeldet, kann im Repository-Menü **Informationen aktualisieren** gewählt werden. Das aktualisiert die Metadaten, installiert aber keine Integration und startet Home Assistant nicht neu. Vorabversionen müssen für den Developer-Kanal eingeschlossen sein. Siehe [HA Marketplace Releases](https://contributors.home-assistant.io/marketplace/guides/releases/) und [HA Marketplace](https://www.home-assistant.io/integrations/marketplace/).

## Versionshinweis im ThermoBuilder-Panel

Die Developer-Weiterentwicklung prüft zusätzlich beim geöffneten Administrator-Panel die öffentlichen [GitHub-Releases](https://docs.github.com/en/rest/releases/releases#list-releases). Der Kanal wird aus der auf dem Datenträger installierten Versionsnummer abgeleitet: dritte Stelle größer 0 = Developer, zweite Stelle größer 0 bei dritter Stelle 0 = Beta, sonst Stable. Die Metadaten der veröffentlichten Releases müssen dazu passen; Entwürfe, niedrigere oder andere Kanalversionen werden nicht als Update angeboten. Es wird keine Einstellung des Marketplace gelesen oder verändert.

Eine zentrale, flüchtige HA-Prüfung begrenzt die Abfrage auf höchstens drei Seiten, verwendet ETags und einen Mindestabstand von zehn Minuten. Nur die öffentliche Release-API wird ohne Token oder private Modell-/Sensordaten gelesen. Bei Nichtverfügbarkeit oder unvollständiger Antwort wird kein aktueller Stand behauptet. Der Hinweis verlinkt auf die konkrete Release-Seite. Installation, Kanalauswahl und Neustart erfolgen weiterhin manuell im Marketplace; das Panel installiert oder lädt nichts automatisch neu.
