package de.lambda9.ready2race.backend.app.event.boundary

import de.lambda9.ready2race.backend.app.auth.boundary.RequestContextResolver
import de.lambda9.ready2race.backend.app.appUserWithQrCode.boundary.appUserWithQrCode
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.awardCeremony.boundary.awardCeremony
import de.lambda9.ready2race.backend.app.caterer.boundary.CatererService
import de.lambda9.ready2race.backend.app.caterer.entity.CatererTransactionViewSort
import de.lambda9.ready2race.backend.app.certificate.boundary.awardCertificate
import de.lambda9.ready2race.backend.app.certificate.boundary.certificate
import de.lambda9.ready2race.backend.app.timingConfig.boundary.eventTimingConfig
import de.lambda9.ready2race.backend.app.timingProfile.boundary.timingProfile
import de.lambda9.ready2race.backend.app.competition.boundary.competition
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.CompetitionExecutionService
import de.lambda9.ready2race.backend.app.event.entity.*
import de.lambda9.ready2race.backend.app.event.entity.CreateEventRequest
import de.lambda9.ready2race.backend.app.event.entity.EventViewSort
import de.lambda9.ready2race.backend.app.eventDay.boundary.eventDay
import de.lambda9.ready2race.backend.app.eventDocument.boundary.eventDocument
import de.lambda9.ready2race.backend.app.eventExportBundle.boundary.eventExportBundle
import de.lambda9.ready2race.backend.app.eventRegistration.boundary.EventRegistrationService
import de.lambda9.ready2race.backend.app.eventRegistration.boundary.eventRegistration
import de.lambda9.ready2race.backend.app.eventRegistration.entity.EventRegistrationViewSort
import de.lambda9.ready2race.backend.app.invoice.boundary.InvoiceService
import de.lambda9.ready2race.backend.app.invoice.entity.InvoiceForEventRegistrationSort
import de.lambda9.ready2race.backend.app.invoice.entity.ProduceInvoicesRequest
import de.lambda9.ready2race.backend.app.material.boundary.eventMaterial
import de.lambda9.ready2race.backend.app.participant.boundary.participantForEvent
import de.lambda9.ready2race.backend.app.participantRequirement.boundary.participantRequirementForEvent
import de.lambda9.ready2race.backend.app.task.boundary.task
import de.lambda9.ready2race.backend.app.participantTracking.boundary.participantTracking
import de.lambda9.ready2race.backend.app.raceclocker.boundary.raceClockerRace
import de.lambda9.ready2race.backend.app.timing.boundary.timing
import de.lambda9.ready2race.backend.app.timing.boundary.TimingDeviceTokenService
import de.lambda9.ready2race.backend.app.ratingcategory.boundary.RatingCategoryService
import de.lambda9.ready2race.backend.app.ratingcategory.entity.RatingCategoriesToEventRequest
import de.lambda9.ready2race.backend.app.ratingcategory.entity.RatingCategoryOrderRequest
import de.lambda9.ready2race.backend.app.workShift.boundary.workShift
import de.lambda9.ready2race.backend.calls.requests.*
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.calls.responses.respondComprehension
import de.lambda9.ready2race.backend.parsing.Parser.Companion.boolean
import de.lambda9.ready2race.backend.parsing.Parser.Companion.uuid
import io.ktor.server.routing.*

fun Route.event() {
    route("/event") {

        post {
            call.respondComprehension {
                val user = !authenticate(Privilege.CreateEventGlobal)

                val body = !receiveKIO(CreateEventRequest.example)
                EventService.addEvent(body, user.id!!)
            }
        }

        get {
            call.respondComprehension {
                val optionalUserAndScope = !optionalAuthenticate(Privilege.Action.READ, Privilege.Resource.EVENT)
                val sessionUser = optionalUserAndScope?.first ?: !optionalAuthenticate()
                val params = !pagination<EventViewSort>()
                EventService.page(params, optionalUserAndScope?.second, optionalUserAndScope?.first, RequestContextResolver.headerOrganizer(call), sessionUser)
            }

        }

        route("/public") {
            get {
                call.respondComprehension {
                    val params = !pagination<EventPublicViewSort>()
                    EventService.pagePublicView(params, RequestContextResolver.headerOrganizer(call))
                }
            }
        }

        route("/registration") {
            get {
                call.respondComprehension {
                    val params = !pagination<EventRegistrationViewSort>()
                    EventRegistrationService.pageView(params, RequestContextResolver.headerOrganizer(call))
                }
            }
        }

        route("/export") {
            get {
                call.respondComprehension {
                    !authenticate(Privilege.ReadEventGlobal)
                    EventService.getEventsForExport()
                }
            }
        }

        route("/{eventId}") {

            eventDay()
            timing()
            competition()
            eventRegistration()
            eventDocument()
            eventMaterial()
            eventExportBundle()
            participantRequirementForEvent()
            participantForEvent()
            task()
            workShift()
            appUserWithQrCode()
            participantTracking()
            certificate()
            awardCertificate()
            awardCeremony()
            eventTimingConfig()
            timingProfile()
            eventNotice()
            raceClockerRace()

            get("/matches") {
                call.respondComprehension {
                    !authenticate(Privilege.ReadEventGlobal)
                    val eventId = !pathParam("eventId", uuid)
                    // "activated" statt "laufend": gefragt wird, ob der Lauf an den Start
                    // gerufen ist - ob er auch schon unterwegs ist, sagt der abgeleitete Zustand.
                    val activated = !optionalQueryParam("activated", boolean)
                    val withoutPlaces = !optionalQueryParam("withoutPlaces", boolean)

                    CompetitionExecutionService.getMatchesByEvent(eventId, activated, withoutPlaces)
                }
            }

            get("/invoicingInfo") {
                call.respondComprehension {
                    !authenticate(Privilege.ReadInvoiceGlobal)
                    val id = !pathParam("eventId", uuid)
                    InvoiceService.getInfoForEvent(id)
                }
            }

            get("/invoices") {
                call.respondComprehension {
                    val (user, scope) = !authenticate(Privilege.Action.READ, Privilege.Resource.INVOICE)
                    val id = !pathParam("eventId", uuid)
                    val params = !pagination<InvoiceForEventRegistrationSort>()
                    InvoiceService.pageForEvent(id, params, user, scope)
                }
            }

            get("/caterer-transactions") {
                call.respondComprehension {
                    !authenticate(Privilege.ReadInvoiceGlobal)
                    val eventId = !pathParam("eventId", uuid)
                    val params = !pagination<CatererTransactionViewSort>()
                    CatererService.pageByEventId(eventId, params)
                }
            }

            get {
                call.respondComprehension {
                    val optionalUserAndScope = !optionalAuthenticate(Privilege.Action.READ, Privilege.Resource.EVENT)
                    val id = !pathParam("eventId", uuid)
                    EventService.getEvent(id, optionalUserAndScope?.second, optionalUserAndScope?.first)
                }
            }

            // Abschnitte der Veranstaltung (ADR-0119): je Bereich ein Teil-Update mit dem Recht des Bereichs.
            put("/setup") {
                call.respondComprehension {
                    val user = !authenticate(Privilege.UpdateEventGlobal)
                    val id = !pathParam("eventId", uuid)
                    val body = !receiveKIO(EventSetupRequest.example)
                    EventSettingsService.updateSetup(id, user.id!!, body)
                }
            }

            // Was an den Apps mit Geräte-Links hängt (ADR-0125): die Rückfrage vor dem Abschalten.
            get("/appUsage") {
                call.respondComprehension {
                    !authenticate(Privilege.UpdateEventGlobal)
                    val id = !pathParam("eventId", uuid)
                    TimingDeviceTokenService.appUsage(id).map { ApiResponse.ListDto(it) }
                }
            }

            route("/settings") {
                put("/planning") {
                    call.respondComprehension {
                        val user = !authenticate(Privilege.UpdateCompetitionGlobal)
                        val id = !pathParam("eventId", uuid)
                        val body = !receiveKIO(EventPlanningSettingsRequest.example)
                        EventSettingsService.updatePlanning(id, user.id!!, body)
                    }
                }
                put("/registration") {
                    call.respondComprehension {
                        val user = !authenticate(Privilege.UpdateRegistrationGlobal)
                        val id = !pathParam("eventId", uuid)
                        val body = !receiveKIO(EventRegistrationSettingsRequest.example)
                        EventSettingsService.updateRegistration(id, user.id!!, body)
                    }
                }
                put("/raceDay") {
                    call.respondComprehension {
                        val user = !authenticate(Privilege.UpdateExecutionGlobal)
                        val id = !pathParam("eventId", uuid)
                        val body = !receiveKIO(EventRaceDaySettingsRequest.example)
                        EventSettingsService.updateRaceDay(id, user.id!!, body)
                    }
                }
                put("/results") {
                    call.respondComprehension {
                        val user = !authenticate(Privilege.UpdateResultGlobal)
                        val id = !pathParam("eventId", uuid)
                        val body = !receiveKIO(EventResultsSettingsRequest.example)
                        EventSettingsService.updateResults(id, user.id!!, body)
                    }
                }
                put("/cash") {
                    call.respondComprehension {
                        val user = !authenticate(Privilege.UpdateInvoiceGlobal)
                        val id = !pathParam("eventId", uuid)
                        val body = !receiveKIO(EventCashSettingsRequest.example)
                        EventSettingsService.updateCash(id, user.id!!, body)
                    }
                }
                put("/displays") {
                    call.respondComprehension {
                        val user = !authenticate(Privilege.UpdateBoardGlobal)
                        val id = !pathParam("eventId", uuid)
                        val body = !receiveKIO(EventDisplaysSettingsRequest.example)
                        EventSettingsService.updateDisplays(id, user.id!!, body)
                    }
                }
            }

            // Duplizieren (ADR-0135): CREATE EVENT beim Ausrichter der Quelle; die Kopie gehört ihm.
            // Das Team reist nur mit, wenn der Anfragende es an der Quelle vergeben dürfte (ADR-0141).
            post("/duplicate") {
                call.respondComprehension {
                    val user = !authenticate(Privilege.CreateEventGlobal)
                    val context = !requestContext()
                    val id = !pathParam("eventId", uuid)
                    val body = !receiveKIO(DuplicateEventRequest.example)
                    EventService.duplicateEvent(id, body, user.id!!, staff = user to context)
                }
            }

            delete {
                call.respondComprehension {
                    !authenticate(Privilege.DeleteEventGlobal)
                    val id = !pathParam("eventId", uuid)
                    EventService.deleteEvent(id)
                }
            }

            post("/produceInvoices") {
                call.respondComprehension {
                    val user = !authenticate(Privilege.CreateInvoiceGlobal)
                    val id = !pathParam("eventId", uuid)
                    val body = !receiveKIO(ProduceInvoicesRequest.example)
                    InvoiceService.createRegistrationInvoicesForEventJobs(id, body, user.id!!)
                }
            }

            route("/ratingCategories") {
                post {
                    call.respondComprehension {
                        val user = !authenticate(Privilege.UpdateCompetitionGlobal)
                        val eventId = !pathParam("eventId", uuid)
                        val body = !receiveKIO(RatingCategoriesToEventRequest.example)
                        // Wertungskategorien eines fremden Ausrichters: 404 (ADR-0115).
                        !requireInContext("ratingCategoryId" to body.ratingCategories.map { it.ratingCategory })

                        RatingCategoryService.assignToEvent(eventId, user.id!!, body)
                    }
                }
                get {
                    call.respondComprehension {
                        val eventId = !pathParam("eventId", uuid)

                        RatingCategoryService.getRatingCategoriesForEvent(eventId)
                    }
                }
                put("/order") {
                    call.respondComprehension {
                        val user = !authenticate(Privilege.UpdateCompetitionGlobal)
                        val eventId = !pathParam("eventId", uuid)
                        val body = !receiveKIO(RatingCategoryOrderRequest.example)

                        RatingCategoryService.updateOrderForEvent(eventId, user.id!!, body)
                    }
                }
                route("/{ratingCategoryId}") {
                    delete {
                        call.respondComprehension {
                            !authenticate(Privilege.UpdateCompetitionGlobal)
                            val eventId = !pathParam("eventId", uuid)
                            val ratingCategoryId = !pathParam("ratingCategoryId", uuid)

                            RatingCategoryService.removeFromEvent(eventId, ratingCategoryId)
                        }
                    }
                }
            }
        }
    }
}