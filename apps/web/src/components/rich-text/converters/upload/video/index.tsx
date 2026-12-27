import * as styles from './styles.css';

export type UploadVideo = {
  readonly src: string;
  readonly label: string;
  readonly caption: string | undefined;
};

// iOS Safari shows a blank frame until playback starts. Seeking just past zero makes it
// load and paint the first frame.
const FIRST_FRAME_FRAGMENT = '#t=0.001';

/** An uploaded video in a rich-text body: the browser's own player, started by the visitor. */
export const UploadVideoFigure = ({ src, label, caption }: UploadVideo) => (
  <figure className={styles.root}>
    <div className={styles.frame}>
      <video className={styles.video} src={`${src}${FIRST_FRAME_FRAGMENT}`} aria-label={label} controls playsInline preload="metadata" />
    </div>
    {caption !== undefined ? <figcaption className={styles.caption}>{caption}</figcaption> : null}
  </figure>
);
