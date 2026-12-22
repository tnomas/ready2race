import {useEffect, useState} from 'react'
import {Avatar, Link, Stack} from '@mui/material'
import InsertDriveFileIcon from '@mui/icons-material/InsertDriveFile'
import {useTranslation} from 'react-i18next'
import {getEventMaterialDamagePhoto} from '@api/sdk.gen.ts'
import {MaterialDamagePhotoDto} from '@api/types.gen.ts'

type Props = {
    eventId: string
    providerId: string
    photos: readonly MaterialDamagePhotoDto[]
}

const Thumb = ({
    eventId,
    providerId,
    photo,
}: {
    eventId: string
    providerId: string
    photo: MaterialDamagePhotoDto
}) => {
    const {t} = useTranslation()
    const [url, setUrl] = useState<string | null>(null)

    useEffect(() => {
        let objectUrl: string | null = null
        let cancelled = false
        getEventMaterialDamagePhoto({path: {eventId, providerId, photoId: photo.id}})
            .then(({data}) => {
                if (data instanceof Blob && !cancelled) {
                    objectUrl = URL.createObjectURL(data)
                    setUrl(objectUrl)
                }
            })
            // Netzfehler: die Miniatur bleibt beim Platzhalter-Symbol.
            .catch(() => undefined)
        return () => {
            cancelled = true
            if (objectUrl) URL.revokeObjectURL(objectUrl)
        }
    }, [eventId, providerId, photo.id])

    const thumb = (
        <Avatar
            variant={'rounded'}
            src={url ?? undefined}
            alt={photo.name}
            sx={{width: 64, height: 64}}>
            <InsertDriveFileIcon />
        </Avatar>
    )
    return url ? (
        <Link
            href={url}
            target={'_blank'}
            rel={'noopener'}
            aria-label={t('material.damage.openPhoto', {name: photo.name})}
            sx={{cursor: 'pointer', display: 'block'}}>
            {thumb}
        </Link>
    ) : (
        thumb
    )
}

/**
 * Die Fotos eines Schadens als Miniaturen, lesend (ADR-0142): für den Ausrichter, der die Schäden
 * seiner Veranstaltung sieht, ohne die Schadensakte des Anbieters zu öffnen. Ein Klick zeigt das
 * Foto in voller Größe in einem neuen Tab.
 */
const MaterialDamagePhotoStrip = ({eventId, providerId, photos}: Props) =>
    photos.length === 0 ? null : (
        <Stack direction={'row'} gap={1} flexWrap={'wrap'} sx={{mt: 1}}>
            {photos.map(photo => (
                <Thumb key={photo.id} eventId={eventId} providerId={providerId} photo={photo} />
            ))}
        </Stack>
    )

export default MaterialDamagePhotoStrip
