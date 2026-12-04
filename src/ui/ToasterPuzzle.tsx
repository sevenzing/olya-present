'use client';

import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import styles from './ToasterPuzzle.module.css';
import { connectPhotoToTerminal, type ToasterConnections } from './toasterPuzzleModel';

export type ToasterPhoto = {
  index: number;
  src: string;
};

export type ToasterPuzzleProps = {
  photos: ToasterPhoto[];
  terminals: string[];
  connections: ToasterConnections;
  canPreview: boolean;
  checking: boolean;
  completed: boolean;
  lockSeconds: number;
  message?: string;
  labels: {
    boardLabel: string;
    photo: (index: number) => string;
    terminal: (letter: string) => string;
    connectPrompt: string;
    check: string;
    checking: string;
    completed: string;
    locked: (seconds: number) => string;
  };
  onConnectionsChange: (connections: ToasterConnections) => void;
  onCheck: () => void;
};

const wireColors = ['#c66d57', '#4f8a74', '#587ea0', '#c39a3e', '#986a9e', '#4f9aa1'];

function rowCenter(index: number, count: number) {
  return ((index + 0.5) / count) * 1000;
}

export function ToasterPuzzle({
  photos,
  terminals,
  connections,
  canPreview,
  checking,
  completed,
  lockSeconds,
  message,
  labels,
  onConnectionsChange,
  onCheck,
}: ToasterPuzzleProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<number | null>(null);
  const [dragPoint, setDragPoint] = useState<{ x: number; y: number } | null>(null);
  const [activeDrag, setActiveDrag] = useState<number | null>(null);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);

  const interactionDisabled = checking || completed || lockSeconds > 0;
  const canShowPreview = canPreview && !message;
  const count = Math.max(photos.length, terminals.length);
  const boardStyle = { '--item-count': count } as CSSProperties;
  const canCheck = photos.every((photo) => Boolean(connections[photo.index]));

  const connect = (photoIndex: number, terminal: string) => {
    if (interactionDisabled) return;
    const current = connections[photoIndex];
    onConnectionsChange(
      connectPhotoToTerminal(connections, photoIndex, current === terminal ? null : terminal),
    );
    setSelectedPhoto(null);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (activeDrag === null || !boardRef.current) return;
    const bounds = boardRef.current.getBoundingClientRect();
    setDragPoint({
      x: ((event.clientX - bounds.left) / bounds.width) * 100,
      y: ((event.clientY - bounds.top) / bounds.height) * 1000,
    });
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (activeDrag === null) return;
    const target = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>('[data-wire-terminal]');
    const terminal = target?.dataset.wireTerminal;
    if (terminal) connect(activeDrag, terminal);
    setActiveDrag(null);
    setDragPoint(null);
    event.preventDefault();
  };

  const beginDrag = (event: PointerEvent<HTMLButtonElement>, photoIndex: number) => {
    if (interactionDisabled || !boardRef.current) return;
    event.preventDefault();
    setSelectedPhoto(photoIndex);
    setActiveDrag(photoIndex);
    const bounds = boardRef.current.getBoundingClientRect();
    setDragPoint({
      x: ((event.clientX - bounds.left) / bounds.width) * 100,
      y: ((event.clientY - bounds.top) / bounds.height) * 1000,
    });
    boardRef.current.setPointerCapture(event.pointerId);
  };

  if (photos.length === 0 || terminals.length === 0) return null;

  return (
    <div>
      <div
        ref={boardRef}
        className={styles.puzzle}
        style={boardStyle}
        aria-label={labels.boardLabel}
        role="group"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          setActiveDrag(null);
          setDragPoint(null);
        }}
        data-testid="toaster-puzzle-board"
      >
        <svg
          className={styles.wires}
          viewBox="0 0 100 1000"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {Object.entries(connections).map(([photoIndex, terminal]) => {
            const from = Number(photoIndex);
            const to = terminals.indexOf(terminal);
            if (from < 0 || from >= photos.length || to < 0) return null;
            const startY = rowCenter(from, count);
            const endY = rowCenter(to, count);
            return (
              <path
                key={from}
                d={`M 51 ${startY} C 53 ${startY}, 56 ${endY}, 58 ${endY}`}
                className={styles.wire}
                style={{ '--wire-color': wireColors[from % wireColors.length] } as CSSProperties}
              />
            );
          })}
          {activeDrag !== null && dragPoint && (
            <path
              d={`M 51 ${rowCenter(activeDrag, count)} C 53 ${rowCenter(activeDrag, count)}, 56 ${dragPoint.y}, ${dragPoint.x} ${dragPoint.y}`}
              className={`${styles.wire} ${styles.wirePreview}`}
              style={
                { '--wire-color': wireColors[activeDrag % wireColors.length] } as CSSProperties
              }
            />
          )}
        </svg>

        <div className={styles.column}>
          {photos.map((photo) => {
            const color = wireColors[photo.index % wireColors.length];
            return (
              <div className={styles.sourceRow} key={photo.index}>
                <button
                  type="button"
                  className={styles.photoButton}
                  aria-label={labels.photo(photo.index)}
                  aria-pressed={selectedPhoto === photo.index}
                  disabled={interactionDisabled}
                  onClick={() =>
                    setSelectedPhoto((current) => (current === photo.index ? null : photo.index))
                  }
                  onPointerDown={(event) => beginDrag(event, photo.index)}
                  onPointerEnter={() => setPreviewIndex(photo.index)}
                  onPointerLeave={() => setPreviewIndex(null)}
                  onFocus={() => setPreviewIndex(photo.index)}
                  onBlur={() => setPreviewIndex(null)}
                  data-testid={`toaster-photo-${photo.index}`}
                  style={{ '--wire-color': color } as CSSProperties}
                >
                  <span className={styles.photoNumber}>{photo.index}</span>
                  <img className={styles.thumbnail} src={photo.src} alt="" draggable={false} />
                  {canShowPreview && previewIndex === photo.index && (
                    <span className={styles.preview} aria-hidden="true">
                      <img src={photo.src} alt="" />
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  className={styles.port}
                  style={{ '--wire-color': color } as CSSProperties}
                  aria-label={labels.photo(photo.index)}
                  disabled={interactionDisabled}
                  onPointerDown={(event) => beginDrag(event, photo.index)}
                  onClick={() => setSelectedPhoto(photo.index)}
                />
              </div>
            );
          })}
        </div>

        <div className={styles.column}>
          {terminals.map((letter, index) => {
            const connectedPhoto = Object.entries(connections).find(
              ([, terminal]) => terminal === letter,
            )?.[0];
            const color =
              connectedPhoto === undefined
                ? undefined
                : wireColors[Number(connectedPhoto) % wireColors.length];
            return (
              <div className={styles.terminalRow} key={letter}>
                <button
                  type="button"
                  className={styles.port}
                  style={color ? ({ '--wire-color': color } as CSSProperties) : undefined}
                  aria-label={labels.terminal(letter)}
                  data-wire-terminal={letter}
                  data-connected={connectedPhoto !== undefined}
                  disabled={interactionDisabled}
                  onClick={() => selectedPhoto !== null && connect(selectedPhoto, letter)}
                  data-testid={`toaster-terminal-${letter}`}
                />
                <button
                  type="button"
                  className={styles.terminalButton}
                  aria-label={labels.terminal(letter)}
                  aria-pressed={selectedPhoto !== null}
                  data-connected={connectedPhoto !== undefined}
                  data-wire-terminal={letter}
                  disabled={interactionDisabled || selectedPhoto === null}
                  onClick={() => selectedPhoto !== null && connect(selectedPhoto, letter)}
                >
                  {letter}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <p className={styles.hint}>{labels.connectPrompt}</p>
      <div className={styles.actions}>
        <button
          className={styles.checkButton}
          type="button"
          disabled={interactionDisabled || !canCheck}
          onClick={onCheck}
          data-testid="toaster-check"
        >
          {completed
            ? labels.completed
            : lockSeconds > 0
              ? labels.locked(lockSeconds)
              : checking
                ? labels.checking
                : labels.check}
        </button>
      </div>

      {message && (
        <p className={styles.message} role="status" data-testid="toaster-message">
          {message}
        </p>
      )}
    </div>
  );
}
