package de.lambda9.ready2race.backend.app.bankAccount.entity

data class AssignedBankAccountDto(
    val assigned: BankAccountDto?,
    /** Nur mit `event`: die Vorgabe des Ausrichters, die gilt, solange die Veranstaltung keine eigene hat. */
    val inherited: BankAccountDto? = null,
)
