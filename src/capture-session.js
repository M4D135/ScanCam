/** Bind async work to the exact list/camera/revision that launched it. */
export function captureContext(state) {
  return Object.freeze({ listId: state.store?.activeId, revision: state.detectionRevision,
    cameraToken: state.cameraToken, imageToken: state.imageToken });
}
export function captureIsCurrent(state, context, source = 'camera') {
  return Boolean(context && context.listId === state.store?.activeId &&
    context.revision === state.detectionRevision &&
    (source === 'text' || (source === 'image' ? context.imageToken === state.imageToken : context.cameraToken === state.cameraToken)));
}
