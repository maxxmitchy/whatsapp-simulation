import { ArrowUp, MoreHorizontal, Sparkles, Video } from 'lucide-react';
import type { MotionProject } from '../../lib/motion/motionTypes';

interface MotionProjectsSectionProps {
  projects: MotionProject[];
  loading: boolean;
  menuProjectId: string | null;
  onToggleMenu: (projectId: string | null) => void;
  onOpen: (project: MotionProject) => void;
  onCreate: (preset: 'aurelia' | 'geo' | 'doc' | 'blank' | 'ai' | 'last-broadcast') => void;
  onDuplicate: (project: MotionProject) => void;
  onDelete: (project: MotionProject) => void;
  dateLabel: (date: string) => string;
}

export default function MotionProjectsSection({
  projects,
  loading,
  menuProjectId,
  onToggleMenu,
  onOpen,
  onCreate,
  onDuplicate,
  onDelete,
  dateLabel,
}: MotionProjectsSectionProps) {
  return (
    <section className="browser-project-library">
      <div className="section-head">
        <div>
          <h2>Motion Studio</h2>
          <span>
            {loading
              ? <span className="skeleton skeleton-inline skeleton-w-lg" aria-hidden="true" />
              : `${projects.length} motion graphic${projects.length === 1 ? '' : 's'} · 3D PBR showcase, curated production gallery & validated MP4 export`}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn primary" onClick={() => onCreate('last-broadcast')}>
            <Video size={13} /> The Last Broadcast
          </button>
          <button className="btn primary" onClick={() => onCreate('aurelia')}>
            <Video size={13} /> Aurelia One 3D Showcase
          </button>
          <button className="btn" onClick={() => onCreate('ai')}>
            <Sparkles size={13} /> Create with AI
          </button>
          <button className="btn" onClick={() => onCreate('doc')}>Documentary Cutout</button>
          <button className="btn" onClick={() => onCreate('geo')}>
            Geographic Explainer <ArrowUp size={13} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="project-grid" aria-busy="true" aria-label="Loading Motion Studio projects">
          <article className="project skeleton-card" aria-hidden="true">
            <div className="project-body">
              <span className="skeleton skeleton-card-title" />
              <span className="skeleton skeleton-card-title-short" />
            </div>
          </article>
        </div>
      ) : projects.length ? (
        <div className="project-grid">
          {projects.map(project => (
            <article
              className={`project ${menuProjectId === project.id ? 'project-menu-open' : ''}`}
              key={project.id}
              onClick={() => onOpen(project)}
              tabIndex={0}
              onKeyDown={event => {
                if (event.key === 'Enter') onOpen(project);
              }}
            >
              <div className="project-body">
                <div className="project-card-top">
                  <span className="project-platform">
                    Motion Studio · {project.aspectRatio} · {project.fps}fps
                  </span>
                  <button
                    className="dots"
                    aria-label="Motion project options"
                    aria-expanded={menuProjectId === project.id}
                    onClick={event => {
                      event.stopPropagation();
                      onToggleMenu(menuProjectId === project.id ? null : project.id);
                    }}
                  >
                    <MoreHorizontal size={17} />
                  </button>
                </div>
                <div className="project-card-title">{project.title}</div>
                {menuProjectId === project.id && (
                  <div className="project-menu" onClick={event => event.stopPropagation()}>
                    <button onClick={() => onOpen(project)}>Open in Motion Studio</button>
                    <button onClick={() => onDuplicate(project)}>Duplicate project</button>
                    <button className="danger" onClick={() => onDelete(project)}>Delete project</button>
                  </div>
                )}
                <div className="project-meta">
                  <span>{project.scenes.length} scenes · {project.width}×{project.height}</span>
                  <span>Edited {dateLabel(project.updatedAt)}</span>
                </div>
                <div className="project-foot">
                  <span className="pill">Motion graphics</span>
                  <span className="people">
                    <i><Video size={12} /></i>
                  </span>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <Video size={25} />
          <b>No Motion Studio projects yet</b>
          <span>
            Create editable 2D/3D explainer videos, animated maps, charts, and paper-cutout documentaries with deterministic MP4 export.
          </span>
          <button className="btn primary" onClick={() => onCreate('geo')}>
            Create Motion Studio project
          </button>
        </div>
      )}
    </section>
  );
}
