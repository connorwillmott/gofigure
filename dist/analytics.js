(() => {
  const config = window.GO_FIGURE_ANALYTICS_CONFIG || {};
  const projectKey = config.projectKey;
  const apiHost = config.apiHost || "https://us.i.posthog.com";

  function optedOut() {
    return navigator.globalPrivacyControl === true || navigator.doNotTrack === "1" ||
      window.posthog?.has_opted_out_capturing?.() === true;
  }

  function safeUrl(value) {
    try {
      const url = new URL(value);
      return ["http:", "https:"].includes(url.protocol) ? url.origin + url.pathname : "";
    } catch { return ""; }
  }

  if (projectKey && !optedOut()) {
    !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetPersonPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
    window.posthog.init(projectKey, {
      api_host: apiHost,
      defaults: "2026-08-30",
      autocapture: false,
      capture_pageview: false,
      disable_session_recording: true,
      before_send(event) {
        if (!event || optedOut()) return null;
        const properties = event.properties || {};
        for (const name of ["$current_url", "$referrer", "$initial_current_url", "$initial_referrer"]) {
          if (name in properties) properties[name] = safeUrl(properties[name]);
        }
        for (const context of ["$set", "$set_once"]) {
          if (!properties[context]) continue;
          for (const name of ["$current_url", "$referrer", "$initial_current_url", "$initial_referrer"]) {
            if (name in properties[context]) properties[context][name] = safeUrl(properties[context][name]);
          }
        }
        return event;
      }
    });
  }

  window.GoFigureAnalytics = {
    track(name, properties = {}) {
      try {
        if (!projectKey || !window.posthog || optedOut() || window.GoFigureUrlContext?.reviewMode) return;
        const social = window.GoFigureSocial;
        const signed_in = !social || social.identityUncertain ? null : Boolean(social.user);
        window.posthog.capture(name, { ...properties, signed_in });
      } catch {}
    },
    getFeatureFlag(name) {
      return projectKey && !optedOut() && window.posthog ? window.posthog.getFeatureFlag(name) : null;
    }
  };
})();
