-- Anlagezeitpunkt einer Zuweisung in der Zone der App statt fest in Europe/Berlin (Review C2).
-- `localtimestamp` folgt der Sitzungszeitzone; die setzt der Postgres-Treiber aus der JVM-Vorgabe,
-- die `AppZone.install` beim Start auf `APP_TIMEZONE` stellt. So rechnet der Zeitpunkt wie jedes
-- `LocalDateTime.now()` der App. V202611220900 bleibt unverändert (schon angewandt).
alter table app_user_has_role
    alter column created_at set default localtimestamp;
