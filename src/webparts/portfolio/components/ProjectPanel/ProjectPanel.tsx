import * as React from 'react';
import {
  Button,
  DrawerBody,
  DrawerFooter,
  DrawerHeader,
  DrawerHeaderTitle,
  OverlayDrawer,
  Portal,
  useId
} from '@fluentui/react-components';
import { DismissRegular, OpenRegular, StarFilled, StarRegular } from '@fluentui/react-icons';
import { IProject, ProjectStatus } from '../../models/IProject';
import { SaveState } from '../../state/saveMachine';
import { useMotionPrefs } from '../../hooks/useMedia';
import { SPRING_VARS } from '../../motion/animate';
import { ProjectDetails } from './ProjectDetails';
import { BottomSheet } from './BottomSheet';
import styles from './ProjectPanel.module.scss';

export interface IProjectPanelProps {
  project: IProject | undefined;
  open: boolean;
  layout: 'drawer' | 'sheet';
  canEditStatus: boolean;
  save: SaveState;
  followPending: boolean;
  statusShakeKey?: number;
  onStatusChange: (status: ProjectStatus) => void;
  onResolveConflict: (keep: 'theirs' | 'mine') => void;
  onRetrySave: () => void;
  onToggleFollow: () => void;
  onOpenInList?: () => void;
  onDismiss: () => void;
  /** Called once the exit motion has finished, so the grid can re-filter and focus can go back. */
  onClosed: () => void;
}

/** The overlay lives in a portal, outside the web part root, so it carries the root's data attributes itself. */
export const OverlayScope: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className }) => {
  const { reduced, coarse } = useMotionPrefs();
  return (
    <div
      className={className}
      data-motion={reduced ? 'reduced' : 'full'}
      data-pointer={coarse ? 'coarse' : 'fine'}
      style={SPRING_VARS as React.CSSProperties}
    >
      {children}
    </div>
  );
};

export const ProjectPanel: React.FC<IProjectPanelProps> = (props) => {
  const { project, open, layout, onDismiss, onClosed } = props;
  const titleId = useId('project-title');
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const { reduced } = useMotionPrefs();

  // The Fluent drawer has its own exit motion; report "closed" once it has run.
  React.useEffect(() => {
    if (layout !== 'drawer' || open || !project) return undefined;
    const t = window.setTimeout(onClosed, reduced ? 120 : 260);
    return () => window.clearTimeout(t);
  }, [layout, open, project, onClosed, reduced]);

  if (!project) return null;

  const header = (
    <div className={styles.headRow}>
      <span className={styles.code}>
        {project.code}
        {project.department ? ` · ${project.department}` : ''}
      </span>
      <Button ref={closeRef} appearance="subtle" aria-label="Close" icon={<DismissRegular />} onClick={onDismiss} className={styles.iconBtn} />
    </div>
  );

  const body = (
    <ProjectDetails
      project={project}
      canEditStatus={props.canEditStatus}
      save={props.save}
      onStatusChange={props.onStatusChange}
      onResolveConflict={props.onResolveConflict}
      onRetrySave={props.onRetrySave}
      statusShakeKey={props.statusShakeKey}
      titleId={titleId}
    />
  );

  const footer = (
    <div className={styles.footRow}>
      <Button
        className={styles.footBtn}
        aria-pressed={project.isFollowing}
        aria-busy={props.followPending || undefined}
        icon={project.isFollowing ? <StarFilled /> : <StarRegular />}
        onClick={props.onToggleFollow}
        data-on={project.isFollowing || undefined}
      >
        {project.isFollowing ? 'Following' : 'Follow'}
      </Button>
      {props.onOpenInList && (
        <Button className={styles.footBtn} icon={<OpenRegular />} onClick={props.onOpenInList}>
          Open in list
        </Button>
      )}
    </div>
  );

  if (layout === 'sheet') {
    return (
      <Portal>
        <OverlayScope>
          <BottomSheet open={open} titleId={titleId} onDismiss={onDismiss} onClosed={onClosed} initialFocus={closeRef} header={header} footer={footer}>
            {body}
          </BottomSheet>
        </OverlayScope>
      </Portal>
    );
  }

  return (
    <OverlayDrawer
      open={open}
      position="end"
      size="medium"
      aria-labelledby={titleId}
      onOpenChange={(_, d) => {
        if (!d.open) onDismiss();
      }}
      className={styles.drawer}
    >
      <DrawerHeader className={styles.drawerHeader}>
        <DrawerHeaderTitle>
          <OverlayScope>{header}</OverlayScope>
        </DrawerHeaderTitle>
      </DrawerHeader>
      <DrawerBody className={styles.drawerBody}>
        <OverlayScope>{body}</OverlayScope>
      </DrawerBody>
      <DrawerFooter className={styles.drawerFooter}>
        <OverlayScope className={styles.grow}>{footer}</OverlayScope>
      </DrawerFooter>
    </OverlayDrawer>
  );
};
