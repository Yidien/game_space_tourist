/**
 * EventBus — singleton publish/subscribe hub.
 * All inter-module communication MUST go through EventBus.
 * Direct module-to-module calls are forbidden.
 */
class EventBusClass {
  constructor() {
    this._listeners = {};
  }

  on(event, callback, context) {
    if (!this._listeners[event]) {
      this._listeners[event] = [];
    }
    const bound = context ? callback.bind(context) : callback;
    bound._original = callback;
    bound._context = context;
    this._listeners[event].push(bound);
    return () => this.off(event, callback, context);
  }

  off(event, callback, context) {
    if (!this._listeners[event]) return;
    this._listeners[event] = this._listeners[event].filter(cb => {
      if (context) return !(cb._original === callback && cb._context === context);
      return cb !== callback && cb._original !== callback;
    });
  }

  emit(event, ...args) {
    if (!this._listeners[event]) return;
    this._listeners[event].forEach(cb => cb(...args));
  }

  once(event, callback) {
    const unsubscribe = this.on(event, (...args) => {
      callback(...args);
      unsubscribe();
    });
  }

  clear() {
    this._listeners = {};
  }
}

export const EventBus = new EventBusClass();
export default EventBus;
