import React, { useState } from "react";
import type { Course, NextClass, QuickLink } from "../types";
import { CloseIcon, PlusIcon } from "./Icons";
import { openExternalUrl } from "../api";

interface Props {
  courses: Course[];
  nextClass: NextClass;
  quickLinks: QuickLink[];
  onUpdateCourses: (courses: Course[]) => void;
  onUpdateNextClass: (nextClass: NextClass) => void;
  onUpdateQuickLinks: (links: QuickLink[]) => void;
  onClose: () => void;
}

export const LearningWindow: React.FC<Props> = ({
  courses,
  nextClass,
  quickLinks,
  onUpdateCourses,
  onUpdateNextClass,
  onUpdateQuickLinks,
  onClose,
}) => {
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [isNewCourse, setIsNewCourse] = useState(false);
  const [editingClass, setEditingClass] = useState(false);
  const [classLabel, setClassLabel] = useState(nextClass.label);
  const [classTime, setClassTime] = useState(nextClass.time);
  const [addingLink, setAddingLink] = useState(false);
  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");

  const bumpProgress = (e: React.MouseEvent, id: string, delta: number) => {
    e.stopPropagation();
    onUpdateCourses(
      courses.map((c) =>
        c.id === id ? { ...c, progress: Math.max(0, Math.min(100, c.progress + delta)) } : c
      )
    );
  };

  const saveCourse = () => {
    if (!editingCourse || !editingCourse.title.trim()) return;
    if (isNewCourse) {
      onUpdateCourses([...courses, editingCourse]);
    } else {
      onUpdateCourses(courses.map((c) => (c.id === editingCourse.id ? editingCourse : c)));
    }
    setEditingCourse(null);
    setIsNewCourse(false);
  };

  const deleteCourse = (id: string) => {
    onUpdateCourses(courses.filter((c) => c.id !== id));
    setEditingCourse(null);
  };

  const saveNextClass = () => {
    onUpdateNextClass({
      label: classLabel.trim() || "Itvedant",
      time: classTime.trim() || "7:00 PM",
    });
    setEditingClass(false);
  };

  const saveNewLink = () => {
    if (!linkTitle.trim() || !linkUrl.trim()) return;
    const normalizedUrl = /^https?:\/\//i.test(linkUrl.trim())
      ? linkUrl.trim()
      : `https://${linkUrl.trim()}`;
    onUpdateQuickLinks([
      ...quickLinks,
      { id: `link-${Date.now()}`, title: linkTitle.trim(), url: normalizedUrl },
    ]);
    setLinkTitle("");
    setLinkUrl("");
    setAddingLink(false);
  };

  return (
    <section className="glass-window" aria-label="Learning">
      <div className="window-header">
        <div className="window-title-group">
          <h1 className="window-title">Learning</h1>
        </div>
        <div className="window-actions">
          <button
            className="glass-btn"
            onClick={() => {
              setIsNewCourse(true);
              setEditingCourse({
                id: `course-${Date.now()}`,
                title: "",
                progress: 0,
                notes: "",
              });
            }}
          >
            <PlusIcon size={14} /> Add course
          </button>
          <button className="close-btn" onClick={onClose} aria-label="Close Learning">
            <CloseIcon />
          </button>
        </div>
      </div>

      <div className="window-body">
        <div className="courses-grid">
          {courses.map((course) => (
            <div
              key={course.id}
              className="course-card"
              onClick={() => {
                setIsNewCourse(false);
                setEditingCourse({ ...course });
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  setIsNewCourse(false);
                  setEditingCourse({ ...course });
                }
              }}
            >
              <div>
                <div className="course-title">{course.title}</div>
                {course.notes && <div className="course-notes">{course.notes}</div>}
              </div>

              <div>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${course.progress}%` }} />
                </div>
                <div className="course-footer">
                  <span className="course-pct">{course.progress}%</span>
                  <div className="course-step-btns">
                    <button className="mini-pill-btn" onClick={(e) => bumpProgress(e, course.id, -5)}>
                      -5
                    </button>
                    <button className="mini-pill-btn" onClick={(e) => bumpProgress(e, course.id, 5)}>
                      +5
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="next-class-wrap">
          <button
            className="next-class-card"
            onClick={() => {
              setClassLabel(nextClass.label);
              setClassTime(nextClass.time);
              setEditingClass(true);
            }}
          >
            Next class: {nextClass.label} {nextClass.time}
          </button>
        </div>

        <div className="quick-links-bar">
          {quickLinks.map((link) => (
            <div
              key={link.id}
              className="quick-link-pill"
              onClick={() => openExternalUrl(link.url)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === "Enter" && openExternalUrl(link.url)}
            >
              <span>{link.title}</span>
              <span
                className="quick-link-remove"
                title="Remove link"
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdateQuickLinks(quickLinks.filter((l) => l.id !== link.id));
                }}
              >
                ×
              </span>
            </div>
          ))}
          <button className="quick-link-pill" onClick={() => setAddingLink(true)}>
            <PlusIcon size={12} /> Add link
          </button>
        </div>
      </div>

      {editingCourse && (
        <div className="sheet-backdrop" onClick={() => setEditingCourse(null)}>
          <div className="sheet-card" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-title">{isNewCourse ? "New Course" : "Edit Course"}</div>
            <label className="field-label">
              Course Name
              <input
                className="glass-input"
                value={editingCourse.title}
                onChange={(e) => setEditingCourse({ ...editingCourse, title: e.target.value })}
                placeholder="e.g. Tableau Visuals"
                autoFocus
              />
            </label>
            <label className="field-label">
              Progress: {editingCourse.progress}%
              <input
                type="range"
                min={0}
                max={100}
                value={editingCourse.progress}
                onChange={(e) =>
                  setEditingCourse({ ...editingCourse, progress: Number(e.target.value) })
                }
              />
            </label>
            <label className="field-label">
              Notes
              <input
                className="glass-input"
                value={editingCourse.notes}
                onChange={(e) => setEditingCourse({ ...editingCourse, notes: e.target.value })}
                placeholder="Short study focus..."
              />
            </label>
            <div className="sheet-actions">
              {!isNewCourse && (
                <button
                  className="glass-btn"
                  style={{ marginRight: "auto", color: "#fca5a5" }}
                  onClick={() => deleteCourse(editingCourse.id)}
                >
                  Delete
                </button>
              )}
              <button className="glass-btn" onClick={() => setEditingCourse(null)}>
                Cancel
              </button>
              <button className="glass-btn glass-btn--primary" onClick={saveCourse}>
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {editingClass && (
        <div className="sheet-backdrop" onClick={() => setEditingClass(false)}>
          <div className="sheet-card" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-title">Set Next Class</div>
            <label className="field-label">
              Class / Topic
              <input
                className="glass-input"
                value={classLabel}
                onChange={(e) => setClassLabel(e.target.value)}
                autoFocus
              />
            </label>
            <label className="field-label">
              Time
              <input
                className="glass-input"
                value={classTime}
                onChange={(e) => setClassTime(e.target.value)}
                placeholder="7:00 PM"
              />
            </label>
            <div className="sheet-actions">
              <button className="glass-btn" onClick={() => setEditingClass(false)}>
                Cancel
              </button>
              <button className="glass-btn glass-btn--primary" onClick={saveNextClass}>
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {addingLink && (
        <div className="sheet-backdrop" onClick={() => setAddingLink(false)}>
          <div className="sheet-card" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-title">Add Quick Link</div>
            <label className="field-label">
              Label
              <input
                className="glass-input"
                value={linkTitle}
                onChange={(e) => setLinkTitle(e.target.value)}
                placeholder="e.g. Wingz Portal"
                autoFocus
              />
            </label>
            <label className="field-label">
              URL
              <input
                className="glass-input"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://wingz.itvedant.com"
              />
            </label>
            <div className="sheet-actions">
              <button className="glass-btn" onClick={() => setAddingLink(false)}>
                Cancel
              </button>
              <button className="glass-btn glass-btn--primary" onClick={saveNewLink}>
                Add
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
