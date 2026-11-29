/* The sky over the map and the weather in it.

   A dome with a gradient that follows the time of day, stars and a moon
   after dark, and rain, snow or fog when the weather turns.  The rain and the
   snow follow the camera, so they are always around the part of the map that
   is on screen. */
var Sky = (function () {

  // the colours of the sky at the three times of the day
  var TIME = {
    day: { top: 0x2f5c96, horizon: 0x86add2, bottom: 0x121820 },
    dusk: { top: 0x2b3c66, horizon: 0xe08a4a, bottom: 0x1e1720 },
    night: { top: 0x05080f, horizon: 0x121c33, bottom: 0x04060a }
  };

  // the weather pulls the colours of the sky towards its own
  var WEATHER = {
    clear: null,
    rain: { top: 0x4c5762, horizon: 0x6d7883, bottom: 0x171b21, mix: 0.62 },
    snow: { top: 0x93a8bd, horizon: 0xccd6de, bottom: 0x39424b, mix: 0.55 },
    fog: { top: 0xa4acb2, horizon: 0xb2b8bd, bottom: 0x5d656b, mix: 0.85 }
  };

  var RAIN = 900;      // the number of drops
  var RAIN_H = 260;    // how high the column of rain is
  var RAIN_R = 340;    // how wide around the camera it falls

  var SNOW = 1500;     // the number of flakes
  var SNOW_H = 190;    // how high the flakes float
  var SNOW_R = 250;    // how wide around the camera they fall

  function rnd(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // two colours into one
  function blend(a, b, t) {
    return new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
  }

  function create(scene) {
    var random = rnd(4242);
    var time = 'day';
    var weather = 'clear';
    var clock = 0;
    var curTop = TIME.day.top;
    var curHor = TIME.day.horizon;
    var curBot = TIME.day.bottom;

    /* --------------------------------------------------------------- the dome */

    var domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(TIME.day.top) },
        horizonColor: { value: new THREE.Color(TIME.day.horizon) },
        bottomColor: { value: new THREE.Color(TIME.day.bottom) }
      },
      vertexShader: [
        'varying vec3 vDir;',
        'void main() {',
        '  vDir = normalize(position);',
        '  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);',
        '}'
      ].join('\n'),
      fragmentShader: [
        'uniform vec3 topColor;',
        'uniform vec3 horizonColor;',
        'uniform vec3 bottomColor;',
        'varying vec3 vDir;',
        'void main() {',
        '  float h = vDir.y;',
        '  vec3 c = mix(bottomColor, horizonColor, smoothstep(-0.30, 0.02, h));',
        '  c = mix(c, topColor, smoothstep(0.02, 0.62, h));',
        '  gl_FragColor = vec4(c, 1.0);',
        '}'
      ].join('\n')
    });
    var dome = new THREE.Mesh(new THREE.SphereGeometry(12000, 24, 16), domeMat);
    dome.frustumCulled = false;
    dome.renderOrder = -1;
    scene.add(dome);

    /* ------------------------------------------------------ stars and the moon */

    var starPos = [];
    for (var i = 0; i < 520; i++) {
      var a = random() * Math.PI * 2;
      var e = Math.acos(random() * 0.94);
      var r = 11000;
      starPos.push(
        Math.sin(e) * Math.cos(a) * r,
        Math.cos(e) * r,
        Math.sin(e) * Math.sin(a) * r
      );
    }
    var starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    var stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
      color: 0xe4ecff, size: 5, sizeAttenuation: false,
      transparent: true, opacity: 0.85, depthWrite: false, fog: false
    }));
    stars.frustumCulled = false;
    stars.visible = false;
    scene.add(stars);

    var moon = new THREE.Mesh(
      new THREE.SphereGeometry(190, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xf6f2e2, fog: false })
    );
    moon.position.set(-6200, 5200, -7200);
    moon.visible = false;
    scene.add(moon);

    var moonGlow = new THREE.Mesh(
      new THREE.CircleGeometry(520, 24),
      new THREE.MeshBasicMaterial({
        color: 0xbfd0f0, transparent: true, opacity: 0.16,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      })
    );
    moonGlow.position.copy(moon.position);
    moonGlow.lookAt(0, 0, 0);
    moonGlow.visible = false;
    scene.add(moonGlow);

    /* ------------------------------------------------------------------ rain */

    var rainPos = new Float32Array(RAIN * 6);
    var rainY = new Float32Array(RAIN);
    for (var d = 0; d < RAIN; d++) {
      var x = (random() - 0.5) * RAIN_R * 2;
      var z = (random() - 0.5) * RAIN_R * 2;
      var y = random() * RAIN_H;
      rainY[d] = y;
      var o = d * 6;
      rainPos[o] = x; rainPos[o + 1] = y; rainPos[o + 2] = z;
      rainPos[o + 3] = x + 0.7; rainPos[o + 4] = y - 7; rainPos[o + 5] = z;
    }
    var rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.Float32BufferAttribute(rainPos, 3));
    var rainMesh = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({
      color: 0xa9c4d8, transparent: true, opacity: 0.5, depthWrite: false, fog: false
    }));
    rainMesh.frustumCulled = false;
    rainMesh.visible = false;
    scene.add(rainMesh);

    /* ------------------------------------------------------------------ snow */

    var snowPos = new Float32Array(SNOW * 3);
    var snowX = new Float32Array(SNOW);
    var snowY = new Float32Array(SNOW);
    var snowPhase = new Float32Array(SNOW);
    var snowSpeed = new Float32Array(SNOW);
    for (var s = 0; s < SNOW; s++) {
      var sx = (random() - 0.5) * SNOW_R * 2;
      var sy = random() * SNOW_H;
      snowX[s] = sx;
      snowY[s] = sy;
      snowPhase[s] = random() * Math.PI * 2;
      snowSpeed[s] = 7 + random() * 9;
      var so = s * 3;
      snowPos[so] = sx; snowPos[so + 1] = sy; snowPos[so + 2] = (random() - 0.5) * SNOW_R * 2;
    }
    var snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.Float32BufferAttribute(snowPos, 3));
    var snowMesh = new THREE.Points(snowGeo, new THREE.PointsMaterial({
      color: 0xffffff, size: 3, sizeAttenuation: false,
      transparent: true, opacity: 0.88, depthWrite: false, fog: false
    }));
    snowMesh.frustumCulled = false;
    snowMesh.visible = false;
    scene.add(snowMesh);

    /* ------------------------------------------------------------- the look */

    // the colours of the sky right now: the time of day with the weather
    // pulled over it
    function look() {
      var t = TIME[time] || TIME.day;
      var top = t.top, hor = t.horizon, bot = t.bottom;
      var w = WEATHER[weather];
      if (w) {
        top = blend(top, w.top, w.mix);
        hor = blend(hor, w.horizon, w.mix);
        bot = blend(bot, w.bottom, w.mix);
      }
      return { top: top, horizon: hor, bottom: bot };
    }

    function apply() {
      var l = look();
      curTop = l.top; curHor = l.horizon; curBot = l.bottom;
      domeMat.uniforms.topColor.value.setHex(l.top);
      domeMat.uniforms.horizonColor.value.setHex(l.horizon);
      domeMat.uniforms.bottomColor.value.setHex(l.bottom);
      var clear = weather === 'clear';
      var dark = time === 'night';
      stars.visible = dark && clear;
      moon.visible = dark && clear;
      moonGlow.visible = dark && clear;
      rainMesh.visible = weather === 'rain';
      snowMesh.visible = weather === 'snow';
    }

    apply();

    return {
      // the time of the day: day, dusk or night
      setTime: function (m) {
        time = TIME[m] ? m : 'day';
        apply();
      },
      // the weather: clear, rain, snow or fog
      setWeather: function (m) {
        weather = WEATHER[m] ? m : 'clear';
        apply();
      },
      // the colour of the horizon, the mist takes it
      horizonHex: function () { return curHor; },
      bottomHex: function () { return curBot; },
      // the rain and the snow follow the part of the map that is on screen
      update: function (dt, cx, cz) {
        var d = dt || 0;
        clock += d;
        if (weather === 'rain') {
          rainMesh.position.set(cx, 0, cz);
          var fall = 150 * d;
          var pos = rainGeo.attributes.position.array;
          for (var i = 0; i < RAIN; i++) {
            var y = rainY[i] - fall;
            if (y < 0) y += RAIN_H;
            rainY[i] = y;
            var o = i * 6;
            pos[o + 1] = y;
            pos[o + 4] = y - 7;
          }
          rainGeo.attributes.position.needsUpdate = true;
        } else if (weather === 'snow') {
          snowMesh.position.set(cx, 0, cz);
          var sp = snowGeo.attributes.position.array;
          for (var k = 0; k < SNOW; k++) {
            var sy = snowY[k] - snowSpeed[k] * d;
            if (sy < 0) sy += SNOW_H;
            snowY[k] = sy;
            var so = k * 3;
            sp[so] = snowX[k] + Math.sin(clock * 0.7 + snowPhase[k]) * 5.5;
            sp[so + 1] = sy;
          }
          snowGeo.attributes.position.needsUpdate = true;
        }
      }
    };
  }

  return { create: create };
})();
