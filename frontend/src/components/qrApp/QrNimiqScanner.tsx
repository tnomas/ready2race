import {useEffect, useRef, useState} from 'react'
import {Alert, AlertTitle, Box, Button, Stack, Typography} from '@mui/material'
import VideocamOffIcon from '@mui/icons-material/VideocamOff'
import FormControl from '@mui/material/FormControl'
import InputLabel from '@mui/material/InputLabel'
import Select from '@mui/material/Select'
import MenuItem from '@mui/material/MenuItem'
import {useFeedback} from '@utils/hooks.ts'
import {useTranslation} from 'react-i18next'

import QrScanner from 'qr-scanner'
import {startScannerWithRetry} from './startScannerWithRetry.ts'

const QrNimiqScanner = (props: {callback: (qrCodeContent: string) => void}) => {
    const feedback = useFeedback()
    const {t} = useTranslation()
    const [cameraId, setCameraId] = useState<string | undefined>(undefined)
    // Die tatsächlich aktive Kamera, wenn das Betriebssystem gewählt hat (facingMode) —
    // nur für die Anzeige im Select, löst keinen Neustart des Streams aus.
    const [activeCameraId, setActiveCameraId] = useState<string | undefined>(undefined)
    // Erst wenn geklärt ist, ob eine gespeicherte Kamerawahl noch gültig ist, darf der
    // Stream starten — sonst liefe kurz die Systemwahl und würde gleich wieder ersetzt.
    const [storedChecked, setStoredChecked] = useState(false)
    const [devices, setDevices] = useState<{id: string; label: string}[]>([])
    // Sind auch die automatischen Wiederholungen gescheitert, zeigt die Komponente
    // eine Meldung statt eines stillen schwarzen Bildes; der Zähler stößt über die
    // Effekt-Abhängigkeiten einen manuellen Neustart an.
    const [cameraFailed, setCameraFailed] = useState(false)
    // Läuft das Bild? Bis dahin steht im Rahmen, dass die Kamera startet – ein leerer weißer Kasten
    // sah aus wie ein Fehler, und niemand wusste, ob Warten hilft.
    const [cameraRunning, setCameraRunning] = useState(false)
    const [restartCount, setRestartCount] = useState(0)
    const videoRef = useRef<HTMLVideoElement>(null)
    const scannerRef = useRef<QrScanner | null>(null)
    // Die Entprellung gehört dem Scanner, nicht der Sitzung: sie muss nur innerhalb einer
    // laufenden Vorschau gelten, nicht über Seitenwechsel hinweg.
    const qrLastScanned = useRef<number>(0)

    // Callback und Feedback bekommen bei jedem Render neue Identitäten (der Aufrufer
    // übergibt eine Inline-Funktion, useFeedback baut sein Objekt jedes Mal neu).
    // Als Effekt-Abhängigkeiten rissen sie die Kamera deshalb bei jedem Render ab
    // und starteten sie neu — genau das ließ die Vorschau auf der Regatta ständig
    // sterben. Über Refs bleiben sie aktuell, ohne den Stream anzufassen.
    const callbackRef = useRef(props.callback)
    callbackRef.current = props.callback
    const feedbackRef = useRef(feedback)
    feedbackRef.current = feedback
    const lastScannedCodeRef = useRef<string | null>(null)

    useEffect(() => {
        QrScanner.listCameras(true)
            .then((cams: {id: string; label: string}[]) => {
                setDevices(cams)
                const storedCameraId = localStorage.getItem('qr_camera_id')
                const validCamera = cams.find(cam => cam.id === storedCameraId)
                if (validCamera) {
                    setCameraId(validCamera.id)
                }
                // Ohne gespeicherte Auswahl wird nicht über Gerätelabels geraten: auf
                // deutschsprachigen iPhones heißen die Kameras „Rückkamera“/„Frontkamera“,
                // „back“/„rear“ matcht dort nie und der Fallback landete auf der Frontkamera.
                // Stattdessen überlässt der Scanner die Wahl per facingMode dem
                // Betriebssystem — das kennt seine logische Rückkamera sprachunabhängig.
            })
            .finally(() => {
                // Auch wenn die Kameraliste nicht zu bekommen war (z. B. Berechtigung
                // gerade verweigert): den Start trotzdem versuchen, damit der Nutzer
                // eine Fehlermeldung mit Wiederholen-Knopf sieht statt gar nichts.
                setStoredChecked(true)
            })
    }, [])

    useEffect(() => {
        if (cameraId) {
            localStorage.setItem('qr_camera_id', cameraId)
        }
    }, [cameraId])

    useEffect(() => {
        const video = videoRef.current
        if (!video || !storedChecked) return
        let cancelled = false

        // Der Scanner verwaltet seinen Kamerastream vollständig selbst — inklusive
        // Stoppen bei App im Hintergrund und Neustart beim Zurückkommen
        // (visibilitychange-Listener der Bibliothek). Ein zusätzlicher eigener
        // getUserMedia-Aufruf daneben öffnete die Kamera doppelt und ließ beim
        // Aufräumen leicht einen Stream offen, der die nächste Öffnung blockierte
        // (NotReadableError auf Android).
        const scanner = new QrScanner(
            video,
            (result: QrScanner.ScanResult) => {
                if (result && result.data && result.data !== lastScannedCodeRef.current) {
                    if (qrLastScanned.current + 2000 < Date.now()) {
                        lastScannedCodeRef.current = result.data
                        qrLastScanned.current = Date.now()
                        callbackRef.current(result.data)
                    }
                }
            },
            {
                returnDetailedScanResult: true,
                // Eine gespeicherte bzw. manuell gewählte Kamera gewinnt. Ohne Auswahl
                // wählt das Betriebssystem per facingMode die logische Rückkamera —
                // funktioniert auf iOS und Android unabhängig von der Gerätesprache.
                // Existiert die gespeicherte Kamera nicht mehr, fällt die Bibliothek
                // selbst auf eine freie Kamera zurück.
                preferredCamera: cameraId ?? 'environment',
            },
        )
        scannerRef.current = scanner

        const runPromise = startScannerWithRetry(scanner, () => cancelled).then(outcome => {
            if (cancelled) return
            if (outcome === 'started') {
                setCameraFailed(false)
                setCameraRunning(true)
                // Das Select soll die tatsächlich aktive Kamera anzeigen, auch wenn
                // das Betriebssystem sie gewählt hat.
                const stream = video.srcObject instanceof MediaStream ? video.srcObject : null
                setActiveCameraId(stream?.getVideoTracks()[0]?.getSettings().deviceId)
            } else if (outcome === 'failed') {
                setCameraFailed(true)
                feedbackRef.current.error(t('qrScanner.cameraError'))
            }
        })

        return () => {
            // start() ist asynchron (getUserMedia): destroy() erst, wenn kein Start
            // mehr in der Luft hängt — sonst startete die Kamera „ins Leere“ oder
            // ihr Stream bliebe offen und blockierte den nächsten Start. stop()
            // vorab ist synchron unbedenklich und gibt die Kamera schnellstmöglich
            // frei; die Bibliothek verwirft dadurch auch einen Stream, den ein noch
            // laufender Start erst danach erhält.
            cancelled = true
            setCameraRunning(false)
            scannerRef.current = null
            scanner.stop()
            void runPromise.finally(() => scanner.destroy())
        }
        // t und qrLastScanned sind absichtlich keine Abhängigkeiten: ein Sprachwechsel soll die
        // laufende Kamera nicht neu starten, und der Ref selbst ändert sich nie.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cameraId, storedChecked, restartCount])

    return (
        <Stack spacing={2} direction="column" alignItems="center" justifyContent="center">
            {/* Das Kamerabild liegt wie jeder Inhalt in einem Behälter mit Rahmen und Radius. Der
                Behälter bleibt auch ohne Bild stehen: das Videoelement trägt den Scanner. */}
            <Box
                sx={{
                    position: 'relative',
                    width: 1,
                    maxWidth: 'min(100%, 70vh)',
                    // Hält den Platz, solange noch kein Bild da ist: Die Knöpfe darunter springen
                    // nicht, wenn die Kamera anläuft.
                    minHeight: cameraRunning ? 0 : 200,
                    display: 'flex',
                    overflow: 'hidden',
                    borderRadius: 1.5,
                    border: 1,
                    borderColor: 'divider',
                    bgcolor: 'background.paper',
                }}>
                <video ref={videoRef} style={{width: '100%', display: 'block'}} muted playsInline />
                {!cameraRunning && (
                    <Stack
                        role="status"
                        spacing={1}
                        sx={{
                            position: 'absolute',
                            inset: 0,
                            alignItems: 'center',
                            justifyContent: 'center',
                            px: 2,
                            textAlign: 'center',
                            color: 'text.secondary',
                        }}>
                        {cameraFailed && <VideocamOffIcon aria-hidden sx={{fontSize: 40}} />}
                        <Typography>
                            {cameraFailed ? t('qrScanner.off') : t('qrScanner.starting')}
                        </Typography>
                    </Stack>
                )}
            </Box>
            {cameraRunning && (
                <Typography color="text.secondary" sx={{width: 1, textAlign: 'center'}}>
                    {t('qrScanner.hint')}
                </Typography>
            )}
            {cameraFailed && (
                <Stack spacing={2} sx={{width: 1}}>
                    <Alert severity="error">
                        <AlertTitle>{t('qrScanner.cameraError')}</AlertTitle>
                        {t('qrScanner.cameraErrorHint')}
                    </Alert>
                    <Button
                        variant="contained"
                        size="large"
                        fullWidth
                        onClick={() => {
                            setCameraFailed(false)
                            setRestartCount(count => count + 1)
                        }}>
                        {t('qrScanner.cameraRetry')}
                    </Button>
                </Stack>
            )}
            {devices.length > 1 && (
                <FormControl fullWidth>
                    <InputLabel id="camera-select-label">{t('qrScanner.camera')}</InputLabel>
                    <Select
                        labelId="camera-select-label"
                        value={cameraId ?? activeCameraId ?? ''}
                        label={t('qrScanner.camera')}
                        onChange={e => setCameraId(e.target.value)}
                        fullWidth>
                        {devices.map((device, index) => (
                            <MenuItem key={device.id} value={device.id} sx={{minHeight: 48}}>
                                {device.label || `${t('qrScanner.camera')} ${index + 1}`}
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>
            )}
        </Stack>
    )
}

export default QrNimiqScanner
