import {useState} from 'react'
import {
    Alert,
    Box,
    Button,
    Card,
    CardActions,
    CardContent,
    IconButton,
    ListItemIcon,
    Menu,
    MenuItem,
    Stack,
    Tooltip,
    Typography,
} from '@mui/material'
import {
    Add as AddIcon,
    ConnectedTvOutlined,
    ContentCopy as ContentCopyIcon,
    Delete as DeleteIcon,
    Edit as EditIcon,
    MoreVert as MoreVertIcon,
    OpenInNew as OpenInNewIcon,
} from '@mui/icons-material'
import {useTranslation} from 'react-i18next'
import {useFeedback, useFetch} from '@utils/hooks'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext'
import {useUser} from '@contexts/user/UserContext.ts'
import {updateBoardGlobal} from '@authorization/privileges.ts'
import BaseDialog from '@components/BaseDialog'
import {EmptyState} from '@components/ui'
import {createBoard, deleteBoard, getBoards, updateBoard} from '@api/sdk.gen'
import {BoardDto, BoardRequest} from '@api/types.gen'
import BoardEditor from './BoardEditor'
import BoardShareDialog from './BoardShareDialog'
import {boardContent} from './boardTemplates.ts'
import {useBoardPartLabel} from './boardPartLabel.ts'

interface BoardsPanelProps {
    eventId: string
}

/**
 * Die Verwaltung der Boards eines Events: Liste, Anlegen, Bearbeiten, Löschen — und je
 * Board die öffentliche URL, die ein montierter Bildschirm lädt.
 */
const BoardsPanel = ({eventId}: BoardsPanelProps) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const {confirmAction} = useConfirmation()
    const user = useUser()

    // Lesen darf, wer die Seite erreicht (READ BOARD oder READ EVENT); schreiben nur, wer eines
    // der beiden Änderungsrechte hat. Ohne diese Prüfung stünden die Knöpfe auch für eine reine
    // Leserolle da und liefen beim Klick in den 403 des Servers.
    const canEdit = user.checkPrivilege(updateBoardGlobal)

    const [reloadKey, setReloadKey] = useState(0)
    const [editorOpen, setEditorOpen] = useState(false)
    const [editingBoard, setEditingBoard] = useState<BoardDto | null>(null)
    const [sharingBoard, setSharingBoard] = useState<BoardDto | null>(null)
    const [menu, setMenu] = useState<{anchor: HTMLElement; board: BoardDto} | null>(null)
    const partLabel = useBoardPartLabel()

    const {data: boards} = useFetch(signal => getBoards({signal, path: {eventId}}), {
        deps: [eventId, reloadKey],
    })

    // Die nackte Adresse der Anzeige, OHNE Token: Sie trägt nur, wo eine Sitzung mit READ
    // BOARD/READ EVENT im Browser liegt (also hier am Verwaltungsrechner). Für ein Gerät ohne
    // Anmeldung führt der Weg über „Link teilen" — deshalb steht der Knopf daneben.
    const publicUrl = (board: BoardDto) => `${window.location.origin}/board/${eventId}/${board.id}`

    const layoutLabel = (board: BoardDto) =>
        t('event.boards.columnCount', {count: board.config.columns ?? 3})

    // Den 422-Grund des Servers zeigen, wenn vorhanden ("layout … expects N tiles",
    // "TEXT needs text"). Der generierte Fehlertyp kennt `details` nicht, deshalb die
    // Prüfung über unknown.
    const showSaveError = (error: unknown) => {
        const details = (error as {details?: unknown}).details
        const reason =
            details !== null &&
            typeof details === 'object' &&
            'reason' in details &&
            typeof (details as {reason?: unknown}).reason === 'string'
                ? (details as {reason: string}).reason
                : undefined
        feedback.error(reason ?? t('common.error.unexpected'))
    }

    /**
     * Zwei Speichern-Wege: [stay] = false schließt wie bisher; true lässt den Editor
     * offen — für den Blick auf den zweiten Bildschirm, der die Änderung mit seinem
     * Poll binnen Sekunden nachzieht, während hier weiter justiert wird.
     *
     * Der Fetch-Client wirft NICHT bei 4xx/5xx, er gibt {error} zurück. Ein try/catch
     * fing hier deshalb nie etwas, und jeder abgelehnte Speichervorgang (z. B. eine
     * 422-Validierung wie „TEXT braucht Text") meldete trotzdem „gespeichert" — daher
     * die explizite Fehlerprüfung je Zweig.
     */
    const handleSubmit = async (request: BoardRequest, stay: boolean) => {
        if (editingBoard) {
            const {error} = await updateBoard({
                path: {eventId, boardId: editingBoard.id},
                body: request,
            })
            if (error) {
                showSaveError(error)
                return
            }
        } else {
            const {data, error} = await createBoard({path: {eventId}, body: request})
            if (error || !data) {
                showSaveError(error)
                return
            }
            // Beim Bleiben nach dem ERSTEN Speichern eines neuen Boards übernimmt der
            // Editor das angelegte Board vom Server: ab jetzt gilt der Bearbeiten-Weg
            // (update statt create) — sonst legte das zweite „Speichern" ein Duplikat
            // an. Der key-Wechsel ('new' → id) remountet den Editor mit dem
            // Server-Stand; der ist identisch mit dem gerade Gespeicherten, es geht
            // also nichts verloren.
            if (stay) setEditingBoard(data)
        }

        feedback.success(t('event.boards.saved'))
        setReloadKey(prev => prev + 1)
        if (!stay) {
            setEditorOpen(false)
            setEditingBoard(null)
        }
    }

    const handleDelete = (board: BoardDto) => {
        confirmAction(
            async () => {
                const {error} = await deleteBoard({path: {eventId, boardId: board.id}})
                if (error) {
                    feedback.error(t('common.error.unexpected'))
                    return
                }
                feedback.success(t('event.boards.deleted'))
                setReloadKey(prev => prev + 1)
            },
            {
                title: t('common.confirmDelete'),
                content: t('event.boards.confirmDelete', {name: board.name}),
                okText: t('common.delete'),
            },
        )
    }

    const isEmpty = boards != null && boards.length === 0

    const createButton = canEdit ? (
        <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => {
                setEditingBoard(null)
                setEditorOpen(true)
            }}
            sx={{cursor: 'pointer'}}>
            {t('event.boards.create')}
        </Button>
    ) : undefined

    return (
        <Box>
            {/* Keine eigene Überschrift: Die Seite heißt schon „Boards“ (ein h1 je Seite, ein
                Abschnitt wiederholt den Seitentitel nicht). Solange es kein Board gibt, steht der
                Anlegen-Knopf im Leerzustand statt hier – nie zweimal derselbe Knopf. */}
            {!isEmpty && (
                <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="flex-start"
                    flexWrap="wrap"
                    gap={1}
                    sx={{mb: 2}}>
                    <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{flex: '1 1 16rem', maxWidth: '76ch'}}>
                        {t('event.boards.description')}
                    </Typography>
                    {createButton}
                </Stack>
            )}

            {isEmpty && (
                <EmptyState
                    icon={<ConnectedTvOutlined />}
                    title={t('event.boards.none')}
                    description={t('event.boards.description')}
                    action={createButton}
                />
            )}

            <Box
                sx={{
                    display: 'grid',
                    gap: 2,
                    gridTemplateColumns: {xs: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)'},
                }}>
                {boards?.map(board => {
                    const content = boardContent(board.config)
                    return (
                        <Card key={board.id} variant="outlined">
                            <CardContent sx={{pb: 1}}>
                                <Stack direction="row" alignItems="flex-start" gap={1}>
                                    <Box sx={{flex: 1, minWidth: 0}}>
                                        <Typography variant="h6" component="h2">
                                            {board.name}
                                        </Typography>
                                        {/* Was der Bildschirm zeigt, in den Worten des Bildschirms –
                                            „3 Spalten · 3 Kacheln“ sagte das nicht. */}
                                        <Typography variant="body2" sx={{overflowWrap: 'anywhere'}}>
                                            {t('event.boards.card.shows', {
                                                what: content.parts.map(partLabel).join(' · '),
                                            })}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            {layoutLabel(board)} ·{' '}
                                            {t('event.boards.tileCount', {
                                                count: board.config.tiles.length,
                                            })}
                                        </Typography>
                                    </Box>
                                    {canEdit && (
                                        <Tooltip
                                            title={t('event.boards.card.more', {name: board.name})}>
                                            <IconButton
                                                aria-label={t('event.boards.card.more', {
                                                    name: board.name,
                                                })}
                                                size="small"
                                                onClick={e =>
                                                    setMenu({anchor: e.currentTarget, board})
                                                }>
                                                <MoreVertIcon fontSize="small" />
                                            </IconButton>
                                        </Tooltip>
                                    )}
                                </Stack>
                                {content.repeated.length > 0 && (
                                    <Alert severity="warning" sx={{mt: 1, py: 0}}>
                                        {t('event.boards.card.repeated')}
                                    </Alert>
                                )}
                            </CardContent>
                            <CardActions sx={{flexWrap: 'wrap', gap: 0.5, px: 2, pb: 2}}>
                                {/* Der Weg für Geräte ohne Anmeldung, und damit die Hauptsache: Am
                                    Ändern-Recht, nicht am Lese-Recht – der Endpunkt stellt ein
                                    Geräte-Token aus und verlangt UPDATE BOARD. */}
                                {canEdit && (
                                    <Button
                                        variant="contained"
                                        size="small"
                                        startIcon={<ConnectedTvOutlined />}
                                        onClick={() => setSharingBoard(board)}
                                        sx={{cursor: 'pointer'}}>
                                        {t('event.boards.card.toScreen')}
                                    </Button>
                                )}
                                <Button
                                    size="small"
                                    component="a"
                                    href={publicUrl(board)}
                                    target="_blank"
                                    rel="noopener"
                                    startIcon={<OpenInNewIcon />}>
                                    {t('event.boards.card.preview')}
                                </Button>
                                {canEdit && (
                                    <Button
                                        size="small"
                                        startIcon={<EditIcon />}
                                        onClick={() => {
                                            setEditingBoard(board)
                                            setEditorOpen(true)
                                        }}
                                        sx={{cursor: 'pointer'}}>
                                        {t('common.edit')}
                                    </Button>
                                )}
                            </CardActions>
                        </Card>
                    )
                })}
            </Box>

            {/* Seltenes und Endgültiges liegt im Menü, nicht neben „Bearbeiten“. */}
            <Menu open={menu !== null} anchorEl={menu?.anchor} onClose={() => setMenu(null)}>
                <MenuItem
                    onClick={() => {
                        if (menu) {
                            void navigator.clipboard.writeText(publicUrl(menu.board))
                            feedback.success(t('event.boards.urlCopied'))
                        }
                        setMenu(null)
                    }}>
                    <ListItemIcon>
                        <ContentCopyIcon fontSize="small" />
                    </ListItemIcon>
                    {t('event.boards.copyUrl')}
                </MenuItem>
                <MenuItem
                    onClick={() => {
                        if (menu) handleDelete(menu.board)
                        setMenu(null)
                    }}>
                    <ListItemIcon>
                        <DeleteIcon fontSize="small" />
                    </ListItemIcon>
                    {t('common.delete')}
                </MenuItem>
            </Menu>

            <BaseDialog
                open={editorOpen}
                onClose={() => {
                    setEditorOpen(false)
                    setEditingBoard(null)
                }}
                maxWidth="lg">
                {/* key erzwingt frischen Editor-State je Board — sonst behielte ein
                    zweites Öffnen die Konfiguration des ersten. */}
                <BoardEditor
                    key={editingBoard?.id ?? 'new'}
                    eventId={eventId}
                    board={editingBoard}
                    onSubmit={handleSubmit}
                    onCancel={() => {
                        setEditorOpen(false)
                        setEditingBoard(null)
                    }}
                />
            </BaseDialog>

            {/* Bewusst erst beim Öffnen gemountet (statt dauerhaft mit open={…}): Der Dialog holt
                seinen Link auf der Öffnen-Flanke, und ein pro Board vorgehaltener Dialog würde
                beim ersten Öffnen den Stand eines vorher gewählten Boards zeigen. */}
            {sharingBoard !== null && (
                <BoardShareDialog
                    open
                    onClose={() => setSharingBoard(null)}
                    eventId={eventId}
                    board={sharingBoard}
                />
            )}
        </Box>
    )
}

export default BoardsPanel
