const LOG_LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };

const currentLevel = LOG_LEVELS[process.env.LOG_LEVEL] ?? LOG_LEVELS.info;


const logger = {
  _format(level, message, meta) {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      ...(meta && Object.keys(meta).length > 0 ? { meta } : {}),
    };
    return JSON.stringify(entry);
  },

  error(message, meta) {
    if (currentLevel >= LOG_LEVELS.error) {
      console.error(this._format('error', message, meta));
    }
  },

  warn(message, meta) {
    if (currentLevel >= LOG_LEVELS.warn) {
      console.warn(this._format('warn', message, meta));
    }
  },

  info(message, meta) {
    if (currentLevel >= LOG_LEVELS.info) {
      console.log(this._format('info', message, meta));
    }
  },

  debug(message, meta) {
    if (currentLevel >= LOG_LEVELS.debug) {
      console.log(this._format('debug', message, meta));
    }
  },
};

export default logger;
