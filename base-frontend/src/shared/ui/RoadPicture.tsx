import classes from './RoadPicture.module.css'
import tallLarge from '@/shared/assets/road/road-tall-960.webp'
import tallSmall from '@/shared/assets/road/road-tall-480.webp'
import wideLarge from '@/shared/assets/road/road-wide-1152.webp'
import wideSmall from '@/shared/assets/road/road-wide-768.webp'

const crops = {
  tall: { src: tallLarge, srcSet: `${tallSmall} 480w, ${tallLarge} 960w`, width: 960, height: 928 },
  wide: {
    src: wideLarge,
    srcSet: `${wideSmall} 768w, ${wideLarge} 1152w`,
    width: 1152,
    height: 735,
  },
}

/** The 3D road scene, decoration only. `sizes` is its width on the page: the browser picks the file by it. */
export function RoadPicture({
  crop,
  sizes,
  className,
}: {
  crop: 'tall' | 'wide'
  sizes: string
  className?: string
}) {
  return <img {...crops[crop]} sizes={sizes} alt="" className={className} fetchPriority="high" />
}

/** A band of the scene across the page; on phones close enough to make out the bus and its passengers. */
export function RoadStrip({ className }: { className?: string }) {
  return (
    <div className={[classes.strip, className].filter(Boolean).join(' ')}>
      <RoadPicture crop="wide" sizes="(max-width: 47.9375em) 155vw, 100vw" />
    </div>
  )
}
