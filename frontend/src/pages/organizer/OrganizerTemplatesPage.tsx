import {lazy, Suspense} from 'react'
import {Box, Stack, Tab, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {useNavigate} from '@tanstack/react-router'
import {organizerTemplatesRoute} from '@routes'
import {
    BankAccountDto,
    CompetitionCategoryDto,
    CompetitionSetupTemplateDto,
    CompetitionTemplateDto,
    ContactInformationDto,
    DocumentTemplateDto,
    EventDocumentTypeDto,
    FeeDto,
    GapDocumentTemplateDto,
    NamedParticipantDto,
    ParticipantRequirementDto,
} from '@api/types.gen.ts'
import {useEntityAdministration} from '@utils/hooks.ts'
import {a11yProps} from '@utils/helpers.ts'
import {loadChunk} from '@utils/chunkReload.ts'
import {LoadingState, PageHeader} from '@components/ui'
import TabSelectionContainer from '@components/tab/TabSelectionContainer.tsx'
import InlineLink from '@components/InlineLink.tsx'
import DocumentTypeTable from '@components/event/document/type/DocumentTypeTable.tsx'
import DocumentTypeDialog from '@components/event/document/type/DocumentTypeDialog.tsx'
import ParticipantRequirementTable from '@components/event/participantRequirement/ParticipantRequirementTable.tsx'
import ParticipantRequirementDialog from '@components/event/participantRequirement/ParticipantRequirementDialog.tsx'
import CompetitionCategoryTable from '@components/event/competition/category/CompetitionCategoryTable.tsx'
import CompetitionCategoryDialog from '@components/event/competition/category/CompetitionCategoryDialog.tsx'
import NamedParticipantTable from '@components/event/competition/namedParticipant/NamedParticipantTable.tsx'
import NamedParticipantDialog from '@components/event/competition/namedParticipant/NamedParticipantDialog.tsx'
import FeeTable from '@components/event/competition/fee/FeeTable.tsx'
import FeeDialog from '@components/event/competition/fee/FeeDialog.tsx'
import CompetitionTemplateTable from '@components/event/competition/template/CompetitionTemplateTable.tsx'
import CompetitionTemplateDialog from '@components/event/competition/template/CompetitionTemplateDialog.tsx'
import DocumentTemplateTable from '@components/documentTemplate/DocumentTemplateTable.tsx'
import DocumentTemplateDialog from '@components/documentTemplate/DocumentTemplateDialog.tsx'
import GapDocumentTemplateTable from '@components/gapDocumentTemplate/GapDocumentTemplateTable.tsx'
import CompetitionSetupTemplateTable from '@components/event/competition/setup/template/CompetitionSetupTemplateTable.tsx'
import CompetitionSetupTemplateDialog from '@components/event/competition/setup/template/CompetitionSetupTemplateDialog.tsx'
import BankAccountTable from '@components/bankAccount/BankAccountTable.tsx'
import BankAccountDialog from '@components/bankAccount/BankAccountDialog.tsx'
import ContactInformationTable from '@components/contactInformation/ContactInformationTable.tsx'
import ContactInformationDialog from '@components/contactInformation/ContactInformationDialog.tsx'
import RatingCategoryPanel from '@components/ratingCategory/RatingCategoryPanel.tsx'
import GlobalConfigurationsTab from '@components/configurations/GlobalConfigurationsTab.tsx'
import {OFFICE_TAB_TEXT_KEYS, OFFICE_TABS, OfficeTab} from './organizerTemplatesLogic.ts'
import {useOrganizerName} from './useOrganizerName.ts'

// Der Lückentext-Dialog bringt den PDF-Editor (pdf.js samt Worker) mit – das schwerste Stück der
// Seite. Er lädt erst, wenn der Reiter „Dokumente & Bedingungen" offen ist.
const GapDocumentTemplateDialog = lazy(() =>
    loadChunk(() => import('@components/gapDocumentTemplate/GapDocumentTemplateDialog.tsx')),
)

/**
 * „Vorlagen: Regattabüro“ im Bereich „Ausrichter“ (Design 7.3, ADR-0127): Wettkampf- und Ablauf-Vorlagen,
 * Kategorien, Wertungskategorien, Teilnehmertypen, Gebühren; Dokumente und Bedingungen; Finanzen
 * (Bankverbindungen, Kontakte) und die Vorgaben des Ausrichters. Alles gehört dem gewählten Ausrichter.
 */
const OrganizerTemplatesPage = () => {
    const {t} = useTranslation()
    const navigate = useNavigate()
    const organizerName = useOrganizerName()

    const {tab} = organizerTemplatesRoute.useSearch()
    const activeTab: OfficeTab = tab ?? OFFICE_TABS[0]

    const switchTab = (next: OfficeTab) => {
        navigate({to: '/organizer/templates', search: {tab: next}}).then()
    }

    const tabProps = (value: OfficeTab) => a11yProps('configuration', value)

    const competitionTemplateAdministrationProps = useEntityAdministration<CompetitionTemplateDto>(
        t('event.competition.template.template'),
    )
    const competitionCategoryAdministrationProps = useEntityAdministration<CompetitionCategoryDto>(
        t('event.competition.category.category'),
    )
    const namedParticipantAdministrationProps = useEntityAdministration<NamedParticipantDto>(
        t('event.competition.namedParticipant.namedParticipant'),
    )
    const feeAdministrationProps = useEntityAdministration<FeeDto>(t('event.competition.fee.fee'))
    const documentTypeAdministrationProps = useEntityAdministration<EventDocumentTypeDto>(
        t('event.document.type.documentType'),
    )
    const participantRequirementAdministrationProps =
        useEntityAdministration<ParticipantRequirementDto>(
            t('participantRequirement.participantRequirement'),
        )
    const competitionSetupTemplateProps = useEntityAdministration<CompetitionSetupTemplateDto>(
        t('event.competition.setup.template.template'),
    )
    const documentTemplateAdministrationProps = useEntityAdministration<DocumentTemplateDto>(
        t('document.template.template'),
    )
    const gapDocumentTemplateAdministrationProps = useEntityAdministration<GapDocumentTemplateDto>(
        t('gap.document.template.template'),
    )
    const bankAccountAdministrationProps = useEntityAdministration<BankAccountDto>(
        t('invoice.bank.account'),
    )
    const contactInformationAdministrationProps = useEntityAdministration<ContactInformationDto>(
        t('contact.information'),
    )

    const globalSettingsLink = (text: string) => (
        <InlineLink to={'/organizer/templates'} search={{tab: 'defaults'}}>
            {text}
        </InlineLink>
    )

    const panel = (() => {
        switch (activeTab) {
            case 'competition-templates':
                return (
                    <>
                        <CompetitionTemplateTable
                            {...competitionTemplateAdministrationProps.table}
                            title={t('event.competition.template.templates')}
                            hints={[t('event.competition.template.tableHint')]}
                        />
                        <CompetitionTemplateDialog
                            {...competitionTemplateAdministrationProps.dialog}
                        />
                        <CompetitionSetupTemplateTable
                            {...competitionSetupTemplateProps.table}
                            title={t('event.competition.setup.template.templates')}
                            hints={[t('event.competition.setup.tableHint')]}
                        />
                        <CompetitionSetupTemplateDialog {...competitionSetupTemplateProps.dialog} />
                    </>
                )
            case 'competition-elements':
                return (
                    <>
                        <CompetitionCategoryTable
                            {...competitionCategoryAdministrationProps.table}
                            title={t('event.competition.category.categories')}
                            hints={[t('event.competition.category.tableHint')]}
                        />
                        <CompetitionCategoryDialog
                            {...competitionCategoryAdministrationProps.dialog}
                        />
                        <RatingCategoryPanel />
                        <NamedParticipantTable
                            {...namedParticipantAdministrationProps.table}
                            title={t('event.competition.namedParticipant.namedParticipants')}
                            hints={[t('event.competition.namedParticipant.tableHint')]}
                        />
                        <NamedParticipantDialog {...namedParticipantAdministrationProps.dialog} />
                        <FeeTable
                            {...feeAdministrationProps.table}
                            title={t('event.competition.fee.fees')}
                            hints={[t('event.competition.fee.tableHint')]}
                        />
                        <FeeDialog {...feeAdministrationProps.dialog} />
                    </>
                )
            case 'event-elements':
                return (
                    <>
                        <DocumentTypeTable
                            {...documentTypeAdministrationProps.table}
                            title={t('event.document.type.documentTypes')}
                            hints={[t('event.document.type.tableHint')]}
                        />
                        <DocumentTypeDialog {...documentTypeAdministrationProps.dialog} />
                        <DocumentTemplateTable
                            {...documentTemplateAdministrationProps.table}
                            title={t('document.template.templates')}
                            hints={[
                                t('document.template.tableHint.1'),
                                <>
                                    {t('document.template.tableHint.2')}
                                    {globalSettingsLink(t('document.template.tableHint.3'))}
                                    {t('document.template.tableHint.4')}
                                </>,
                            ]}
                        />
                        <DocumentTemplateDialog {...documentTemplateAdministrationProps.dialog} />
                        <GapDocumentTemplateTable
                            {...gapDocumentTemplateAdministrationProps.table}
                            title={t('gap.document.template.templates')}
                            hints={[t('gap.document.template.tableHint')]}
                        />
                        <Suspense fallback={null}>
                            <GapDocumentTemplateDialog
                                {...gapDocumentTemplateAdministrationProps.dialog}
                            />
                        </Suspense>
                        <ParticipantRequirementTable
                            {...participantRequirementAdministrationProps.table}
                            title={t('participantRequirement.participantRequirements')}
                            hints={[t('participantRequirement.tableHint')]}
                        />
                        <ParticipantRequirementDialog
                            {...participantRequirementAdministrationProps.dialog}
                        />
                    </>
                )
            case 'finance':
                return (
                    <>
                        <ContactInformationTable
                            {...contactInformationAdministrationProps.table}
                            title={t('contact.contacts')}
                            hints={[
                                t('contact.tableHint.1'),
                                <>
                                    {t('contact.tableHint.2')}
                                    {globalSettingsLink(t('contact.tableHint.3'))}
                                    {t('contact.tableHint.4')}
                                </>,
                            ]}
                        />
                        <ContactInformationDialog
                            {...contactInformationAdministrationProps.dialog}
                        />
                        <BankAccountTable
                            {...bankAccountAdministrationProps.table}
                            title={t('invoice.bank.accounts')}
                            hints={[
                                t('invoice.bank.tableHint.1'),
                                <>
                                    {t('invoice.bank.tableHint.2')}
                                    {globalSettingsLink(t('invoice.bank.tableHint.3'))}
                                    {t('invoice.bank.tableHint.4')}
                                </>,
                            ]}
                        />
                        <BankAccountDialog {...bankAccountAdministrationProps.dialog} />
                    </>
                )
            case 'defaults':
                return <GlobalConfigurationsTab />
        }
    })()

    return (
        <Box>
            <PageHeader title={t('organizer.area.templatesOffice')} subtitle={organizerName} />
            <TabSelectionContainer activeTab={activeTab} setActiveTab={switchTab}>
                {OFFICE_TABS.map(value => (
                    <Tab
                        key={value}
                        label={t(OFFICE_TAB_TEXT_KEYS[value].label)}
                        sx={{cursor: 'pointer'}}
                        {...tabProps(value)}
                    />
                ))}
            </TabSelectionContainer>
            <Box
                role={'tabpanel'}
                id={`configuration-tabpanel-${activeTab}`}
                aria-labelledby={`configuration-tab-${activeTab}`}
                sx={{pt: 2}}>
                <Typography variant={'body2'} color={'text.secondary'} sx={{mb: 3}}>
                    {t(OFFICE_TAB_TEXT_KEYS[activeTab].description)}
                </Typography>
                <Suspense fallback={<LoadingState />}>
                    <Stack spacing={{xs: 2, sm: 3}}>{panel}</Stack>
                </Suspense>
            </Box>
        </Box>
    )
}

export default OrganizerTemplatesPage
