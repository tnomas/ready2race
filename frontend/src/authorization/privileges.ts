import {Privilege} from '@api/types.gen.ts'

export const createUserGlobal: Privilege = {action: 'CREATE', resource: 'USER', scope: 'GLOBAL'}
export const readUserGlobal: Privilege = {action: 'READ', resource: 'USER', scope: 'GLOBAL'}
export const readUserOwn: Privilege = {action: 'READ', resource: 'USER', scope: 'OWN'}
export const updateUserGlobal: Privilege = {action: 'UPDATE', resource: 'USER', scope: 'GLOBAL'}
export const updateUserOwn: Privilege = {action: 'UPDATE', resource: 'USER', scope: 'OWN'}

export const createEventGlobal: Privilege = {action: 'CREATE', resource: 'EVENT', scope: 'GLOBAL'}
export const readEventOwn: Privilege = {action: 'READ', resource: 'EVENT', scope: 'OWN'}
export const readEventGlobal: Privilege = {action: 'READ', resource: 'EVENT', scope: 'GLOBAL'}
export const updateEventGlobal: Privilege = {action: 'UPDATE', resource: 'EVENT', scope: 'GLOBAL'}
export const deleteEventGlobal: Privilege = {action: 'DELETE', resource: 'EVENT', scope: 'GLOBAL'}

export const createClubGlobal: Privilege = {action: 'CREATE', resource: 'CLUB', scope: 'GLOBAL'}
export const createClubOwn: Privilege = {action: 'CREATE', resource: 'CLUB', scope: 'OWN'}
export const readClubGlobal: Privilege = {action: 'READ', resource: 'CLUB', scope: 'GLOBAL'}
export const readClubOwn: Privilege = {action: 'READ', resource: 'CLUB', scope: 'OWN'}
export const updateClubGlobal: Privilege = {action: 'UPDATE', resource: 'CLUB', scope: 'GLOBAL'}
export const updateClubOwn: Privilege = {action: 'UPDATE', resource: 'CLUB', scope: 'OWN'}
export const deleteClubGlobal: Privilege = {action: 'DELETE', resource: 'CLUB', scope: 'GLOBAL'}

export const updateAppQrManagementGlobal: Privilege = {
    action: 'UPDATE',
    resource: 'APP_QR_MANAGEMENT',
    scope: 'GLOBAL',
}
export const updateAppCompetitionCheckGlobal: Privilege = {
    action: 'UPDATE',
    resource: 'APP_COMPETITION_CHECK',
    scope: 'GLOBAL',
}
export const updateAppEventRequirementGlobal: Privilege = {
    action: 'UPDATE',
    resource: 'APP_EVENT_REQUIREMENT',
    scope: 'GLOBAL',
}
export const updateAppCatererGlobal: Privilege = {
    action: 'UPDATE',
    resource: 'APP_CATERER',
    scope: 'GLOBAL',
}
export const updateAppTimingGlobal: Privilege = {
    action: 'UPDATE',
    resource: 'APP_TIMING',
    scope: 'GLOBAL',
}

export const createRegistrationGlobal: Privilege = {
    action: 'CREATE',
    resource: 'REGISTRATION',
    scope: 'GLOBAL',
}
export const createRegistrationOwn: Privilege = {
    action: 'CREATE',
    resource: 'REGISTRATION',
    scope: 'OWN',
}
export const readRegistrationGlobal: Privilege = {
    action: 'READ',
    resource: 'REGISTRATION',
    scope: 'GLOBAL',
}
export const readRegistrationOwn: Privilege = {
    action: 'READ',
    resource: 'REGISTRATION',
    scope: 'OWN',
}
export const updateRegistrationGlobal: Privilege = {
    action: 'UPDATE',
    resource: 'REGISTRATION',
    scope: 'GLOBAL',
}
export const updateRegistrationOwn: Privilege = {
    action: 'UPDATE',
    resource: 'REGISTRATION',
    scope: 'OWN',
}
export const deleteRegistrationGlobal: Privilege = {
    action: 'DELETE',
    resource: 'REGISTRATION',
    scope: 'GLOBAL',
}
export const deleteRegistrationOwn: Privilege = {
    action: 'DELETE',
    resource: 'REGISTRATION',
    scope: 'OWN',
}
export const createInvoiceGlobal: Privilege = {
    action: 'CREATE',
    resource: 'INVOICE',
    scope: 'GLOBAL',
}
export const readInvoiceGlobal: Privilege = {
    action: 'READ',
    resource: 'INVOICE',
    scope: 'GLOBAL',
}
export const readInvoiceOwn: Privilege = {
    action: 'READ',
    resource: 'INVOICE',
    scope: 'OWN',
}
export const updateInvoiceGlobal: Privilege = {
    action: 'UPDATE',
    resource: 'INVOICE',
    scope: 'GLOBAL',
}

export const createSubstitutionGlobal: Privilege = {
    action: 'CREATE',
    resource: 'SUBSTITUTION',
    scope: 'GLOBAL',
}
export const deleteSubstitutionGlobal: Privilege = {
    action: 'DELETE',
    resource: 'SUBSTITUTION',
    scope: 'GLOBAL',
}
export const updateWebDavGlobal: Privilege = {
    action: 'UPDATE',
    resource: 'WEB_DAV',
    scope: 'GLOBAL',
}
export const readWebDavGlobal: Privilege = {
    action: 'READ',
    resource: 'WEB_DAV',
    scope: 'GLOBAL',
}

export const updateResultGlobal: Privilege = {
    action: 'UPDATE',
    resource: 'RESULT',
    scope: 'GLOBAL',
}

export const updateResultOwn: Privilege = {
    action: 'UPDATE',
    resource: 'RESULT',
    scope: 'OWN',
}

export const readResultGlobal: Privilege = {
    action: 'READ',
    resource: 'RESULT',
    scope: 'GLOBAL',
}

export const readResultOwn: Privilege = {
    action: 'READ',
    resource: 'RESULT',
    scope: 'OWN',
}

export const readLiveDashboardGlobal: Privilege = {
    action: 'READ',
    resource: 'LIVE_DASHBOARD',
    scope: 'GLOBAL',
}
export const updateLiveDashboardGlobal: Privilege = {
    action: 'UPDATE',
    resource: 'LIVE_DASHBOARD',
    scope: 'GLOBAL',
}

// Die Board-Verwaltung (öffentliche Anzeigen, Stream-Overlays) für Rollen, die keine
// Veranstaltung bearbeiten dürfen. Das Backend lässt UPDATE EVENT weiterhin gleichwertig zu.
export const readBoardGlobal: Privilege = {
    action: 'READ',
    resource: 'BOARD',
    scope: 'GLOBAL',
}
export const updateBoardGlobal: Privilege = {
    action: 'UPDATE',
    resource: 'BOARD',
    scope: 'GLOBAL',
}

// Der Stream (Livestream-Overlay) braucht dieselbe Trennung wie die Boards: Streamer
// pflegen ihre Overlay-Konfiguration, aber nicht das ganze Event.
export const readStreamGlobal: Privilege = {
    action: 'READ',
    resource: 'STREAM',
    scope: 'GLOBAL',
}
export const updateStreamGlobal: Privilege = {
    action: 'UPDATE',
    resource: 'STREAM',
    scope: 'GLOBAL',
}

export const updateAdministrationConfigGlobal: Privilege = {
    action: 'UPDATE',
    resource: 'ADMINISTRATION',
    scope: 'GLOBAL',
}

export const readAdministrationConfigGlobal: Privilege = {
    action: 'READ',
    resource: 'ADMINISTRATION',
    scope: 'GLOBAL',
}

export const readMaterialOwn: Privilege = {
    action: 'READ',
    resource: 'MATERIAL',
    scope: 'OWN',
}

export const readMaterialGlobal: Privilege = {
    action: 'READ',
    resource: 'MATERIAL',
    scope: 'GLOBAL',
}

export const updateMaterialOwn: Privilege = {
    action: 'UPDATE',
    resource: 'MATERIAL',
    scope: 'OWN',
}

export const updateMaterialGlobal: Privilege = {
    action: 'UPDATE',
    resource: 'MATERIAL',
    scope: 'GLOBAL',
}

// Rollen verwalten (anlegen als Kopie eines Jobs, ändern, löschen).
export const createRoleGlobal: Privilege = {action: 'CREATE', resource: 'ROLE', scope: 'GLOBAL'}
export const readRoleGlobal: Privilege = {action: 'READ', resource: 'ROLE', scope: 'GLOBAL'}
export const updateRoleGlobal: Privilege = {action: 'UPDATE', resource: 'ROLE', scope: 'GLOBAL'}
export const deleteRoleGlobal: Privilege = {action: 'DELETE', resource: 'ROLE', scope: 'GLOBAL'}

// Rollen zuweisen und entziehen.
export const readStaffGlobal: Privilege = {action: 'READ', resource: 'STAFF', scope: 'GLOBAL'}
export const updateStaffGlobal: Privilege = {action: 'UPDATE', resource: 'STAFF', scope: 'GLOBAL'}

// Die Sperre nach oben: nur der Superadmin trägt es.
export const updateSystemGlobal: Privilege = {action: 'UPDATE', resource: 'SYSTEM', scope: 'GLOBAL'}

// Rechte je App (ADR-0117): Die Rolle einer App bedient sie und richtet sie ein. Die Oberfläche stellt
// ihre Prüfungen erst nach B3b um; bis dahin tragen Admin und Wettkampfleitung alle Teilrechte.
export const updateCompetitionGlobal: Privilege = {
    action: 'UPDATE',
    resource: 'COMPETITION',
    scope: 'GLOBAL',
}
export const updateExecutionGlobal: Privilege = {
    action: 'UPDATE',
    resource: 'EXECUTION',
    scope: 'GLOBAL',
}
export const updateTimingGlobal: Privilege = {action: 'UPDATE', resource: 'TIMING', scope: 'GLOBAL'}
export const updateTaskGlobal: Privilege = {action: 'UPDATE', resource: 'TASK', scope: 'GLOBAL'}
export const readTemplateGlobal: Privilege = {action: 'READ', resource: 'TEMPLATE', scope: 'GLOBAL'}
export const updateTemplateGlobal: Privilege = {
    action: 'UPDATE',
    resource: 'TEMPLATE',
    scope: 'GLOBAL',
}
