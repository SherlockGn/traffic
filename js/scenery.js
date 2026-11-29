/* Scenery for the blocks between the roads.  Every park gets a lawn, but
   two of the blocks get something else: one turns into a beach with a game
   of volleyball, the other into a fairground.  There a little train runs
   round a plaza, with a carousel, a big wheel, a tea cup ride, a clock
   tower, an arch, an inflatable castle, a game stall, a cart of balloons
   and some benches.

   Everything that stands still is merged into the scenery mesh.  Everything
   that moves is handed back as its own object, so the render loop can drive
   it. */
var Scenery = (function () {

  var BEACH = {
    sand: 0xd7c28c,
    court: 0xc8b177,
    sea: 0x2f86ab,
    deep: 0x1d6285,
    trunk: 0x8a6a44,
    leaf: 0x3f8a46,
    post: 0x8d939b,
    pole: 0xa8aeb6,
    net: 0xe8eff4
  };

  var FUN = {
    ground: 0x474d56,
    plaza: 0x5c636d,
    sleeper: 0x6d5339,
    rail: 0x9b8a70,
    cream: 0xf3ecda,
    red: 0xd94f3d,
    blue: 0x3f7fc9,
    pink: 0xe87ba8,
    green: 0x4fae63,
    yellow: 0xf2c94c,
    purple: 0x9a6fd0,
    steel: 0x9aa5b1,
    dark: 0x2b3038,
    gold: 0xe8b64c,
    wood: 0x8a5a3b
  };

  // the colours the rides are painted in
  var FAIR_COLORS = [FUN.red, FUN.yellow, FUN.blue, FUN.green, FUN.pink, FUN.purple];

  function mat(hex, rough) {
    return new THREE.MeshStandardMaterial({
      color: hex, roughness: rough === undefined ? 0.7 : rough
    });
  }

  /* A patch of ground with a wandering edge, used for the lagoon.  The
     triangles are wound by hand, so the face of the patch looks up. */
  function blobGeo(cx, cz, rx, rz, seed, y) {
    var n = 30;
    var pos = [];
    for (var i = 0; i < n; i++) {
      var a = i / n * Math.PI * 2;
      var wob = 1 + 0.14 * Math.sin(a * 3 + seed) + 0.08 * Math.sin(a * 5 - seed * 1.7);
      pos.push(cx + Math.cos(a) * rx * wob, y, cz + Math.sin(a) * rz * wob);
    }
    pos.push(cx, y, cz);
    var idx = [];
    for (i = 0; i < n; i++) {
      idx.push(n, (i + 1) % n, i);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  /* ------------------------------------------------------------- beach */

  function beach(api, x0, x1, y0, y1) {
    var parts = [], meshes = [];
    var rnd = api.rnd;

    function add(geo, hex) { parts.push({ geo: geo, color: api.rgb(hex) }); }
    function box(w, h, d, x, y, z, hex, rot) {
      var g = new THREE.BoxGeometry(w, h, d);
      if (rot) g.rotateZ(rot);
      g.translate(x, y, z);
      add(g, hex);
    }
    function cyl(r, h, x, y, z, hex, seg) {
      var g = new THREE.CylinderGeometry(r, r, h, seg || 10);
      g.translate(x, y, z);
      add(g, hex);
    }

    var w = x1 - x0, d = y1 - y0;
    var mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    var G = 0.4;                       // the height of the sand

    // the sand
    box(w, 0.5, d, mx, G - 0.25, my, BEACH.sand);

    // the lagoon, with a shore that wanders
    var lx = x0 + w * 0.25, lz = my + 6;
    add(blobGeo(lx, lz, 34, 41, 1.3, G + 0.04), BEACH.deep);
    add(blobGeo(lx, lz, 31, 38, 1.3, G + 0.06), BEACH.sea);

    // the volleyball court
    var cx = x0 + w * 0.68, cz = my - 6;
    box(34, 0.04, 20, cx, G + 0.02, cz, BEACH.court);
    cyl(0.5, 9, cx - 11, G + 4.5, cz, BEACH.post, 8);
    cyl(0.5, 9, cx + 11, G + 4.5, cz, BEACH.post, 8);
    box(22, 0.5, 0.3, cx, G + 8.2, cz, BEACH.post);

    // the net, a mesh of thin bars
    for (var nv = -5; nv <= 5; nv++) {
      box(0.22, 6.4, 0.12, cx + nv * 2, G + 5.1, cz, BEACH.net);
    }
    for (var nh = 0; nh < 4; nh++) {
      box(22, 0.22, 0.12, cx, G + 2.2 + nh * 2, cz, BEACH.net);
    }

    // the ball, arcing over the net
    var ballGeo = api.merge([
      { geo: ballWedge(0.0, Math.PI * 2 / 3, 0xf6f4ec), color: api.rgb(0xf6f4ec) },
      { geo: ballWedge(Math.PI * 2 / 3, Math.PI * 2 / 3, FUN.blue), color: api.rgb(FUN.blue) },
      { geo: ballWedge(Math.PI * 4 / 3, Math.PI * 2 / 3, FUN.red), color: api.rgb(FUN.red) }
    ]);
    var ball = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: 0.55
    }));
    ball.castShadow = true;
    meshes.push(ball);

    // palm trees along the shore
    for (var i = 0; i < 4; i++) {
      var pa = i / 4 * Math.PI * 2 + 0.6;
      palm(lx + Math.cos(pa) * 40, lz + Math.sin(pa) * 46, G);
    }
    // a couple more by the court
    palm(cx - 26, cz + 26, G);
    palm(cx + 30, cz - 22, G);

    // parasols, towels and a deck chair
    for (i = 0; i < 4; i++) {
      parasol(cx - 34 + i * 22, cz + (i % 2 ? 20 : -20), G);
    }
    var towel = [0xf0ece0, 0xe87f5f, 0x5f9fd8, 0xf2c94c];
    for (i = 0; i < 4; i++) {
      var tx = cx - 30 + rnd() * 60, tz = cz - 30 + rnd() * 60;
      box(9, 0.2, 5, tx, G + 0.1, tz, towel[(rnd() * towel.length) | 0], rnd() * 0.8 - 0.4);
    }
    chair(cx + 18, cz + 12, G);

    function palm(px, pz, ground) {
      var h = 11 + rnd() * 3;
      var lean = (rnd() - 0.5) * 4;
      var seg = 5, th = h / seg;
      for (var s = 0; s < seg; s++) {
        var t = s / seg;
        var g = new THREE.CylinderGeometry(0.75 - t * 0.3, 0.95 - t * 0.3, th + 0.15, 7);
        g.translate(px + lean * t * t, ground + th * (s + 0.5), pz);
        add(g, BEACH.trunk);
      }
      var top = ground + h;
      for (var f = 0; f < 7; f++) {
        var fr = new THREE.BoxGeometry(0.8, 0.25, 8.5);
        fr.translate(0, 0, 4.2);
        fr.rotateX(0.34);
        fr.rotateY(f / 7 * Math.PI * 2);
        fr.translate(px + lean, top, pz);
        add(fr, BEACH.leaf);
      }
    }

    function parasol(px, pz, ground) {
      cyl(0.28, 6.4, px, ground + 3.2, pz, BEACH.pole, 8);
      for (var s = 0; s < 8; s++) {
        var g = new THREE.ConeGeometry(4.4, 2.6, 3, 1, true, s / 8 * Math.PI * 2, Math.PI / 4);
        g.translate(px, ground + 6.2, pz);
        add(g, s % 2 ? 0xf5f2e8 : FUN.red);
      }
    }

    function chair(px, pz, ground) {
      // a lounger: a flat pad with a raised back on four short legs
      var seat = new THREE.BoxGeometry(5, 0.4, 2.2);
      seat.translate(px, ground + 1.3, pz);
      add(seat, 0xf5f2e8);
      var back = new THREE.BoxGeometry(5, 0.4, 1.95);
      back.rotateX(-1.055);
      back.translate(px, ground + 2.35, pz - 0.625);
      add(back, 0xf5f2e8);
      for (var s = -1; s <= 1; s += 2) {
        for (var t = -1; t <= 1; t += 2) {
          var leg = new THREE.BoxGeometry(0.35, 1.3, 0.35);
          leg.translate(px + s * 2.1, ground + 0.65, pz + t * 0.75);
          add(leg, FUN.wood);
        }
      }
    }

    function ballWedge(start, len, hex) {
      var g = new THREE.SphereGeometry(1.3, 12, 10, start, len);
      return g;
    }

    return {
      parts: parts,
      meshes: meshes,
      update: function (t) {
        // the ball goes over the net and comes back
        var u = (t % 1.9) / 1.9;
        var side = u < 0.5 ? 0 : 1;
        var u2 = side ? (u - 0.5) * 2 : u * 2;
        var dir = side ? 1 : -1;
        ball.position.set(
          cx + dir * (2 + u2 * 20),
          G + 1.2 + Math.sin(u2 * Math.PI) * 7,
          cz + Math.sin(u * 3.1) * 1.5
        );
        ball.rotation.set(t * 3.1, t * 2.2, 0);
      }
    };
  }

  /* -------------------------------------------------------- fairground */

  function fair(api, x0, x1, y0, y1) {
    var parts = [], meshes = [];
    var rnd = api.rnd;

    function add(geo, hex) { parts.push({ geo: geo, color: api.rgb(hex) }); }
    function box(w, h, d, x, y, z, hex, rot) {
      var g = new THREE.BoxGeometry(w, h, d);
      if (rot) g.rotateZ(rot);
      g.translate(x, y, z);
      add(g, hex);
    }
    function cyl(r1, r2, h, x, y, z, hex, seg) {
      var g = new THREE.CylinderGeometry(r1, r2, h, seg || 12);
      g.translate(x, y, z);
      add(g, hex);
    }
    function ball(r, x, y, z, hex, sx, sy, sz) {
      var g = new THREE.SphereGeometry(r, 12, 10);
      if (sx) g.scale(sx, sy || 1, sz || 1);
      g.translate(x, y, z);
      add(g, hex);
    }
    function cone(r, h, x, y, z, hex, seg) {
      var g = new THREE.ConeGeometry(r, h, seg || 12);
      g.translate(x, y, z);
      add(g, hex);
    }

    var w = x1 - x0, d = y1 - y0;
    var mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    var G = 0.4;

    // the ground of the fair
    box(w, 0.5, d, mx, G - 0.25, my, FUN.ground);

    /* The little train runs round a loop that goes through the whole
       fairground, so the track is laid out first and the rides stand
       inside it.  The loop is a rounded square, so the middle of the
       fairground stays free for the plaza. */
    var TR = { rx: 86, rz: 45, n: 6 };
    var N = 120;

    // a point on the loop, and the way the track points there
    function trackPoint(a) {
      var c = Math.cos(a), s = Math.sin(a);
      var e = 2 / TR.n;
      var x = mx + TR.rx * (c < 0 ? -1 : 1) * Math.pow(Math.abs(c), e);
      var z = my + TR.rz * (s < 0 ? -1 : 1) * Math.pow(Math.abs(s), e);
      return { x: x, z: z };
    }
    function trackAngle(a) {
      var p0 = trackPoint(a - 0.02), p1 = trackPoint(a + 0.02);
      return Math.atan2(p1.z - p0.z, p1.x - p0.x);
    }

    // the floor of the plaza, inside the loop
    box(mx, G + 0.02, my, 150, 0.04, 76, FUN.plaza);

    for (var i = 0; i < N; i++) {
      var a = i / N * Math.PI * 2;
      var pt = trackPoint(a);
      var ang = trackAngle(a);
      var sl = new THREE.BoxGeometry(4.6, 0.35, 6.4);
      sl.rotateY(-ang);
      sl.translate(pt.x, G + 0.2, pt.z);
      add(sl, FUN.sleeper);
      for (var s = -1; s <= 1; s += 2) {
        var rl = new THREE.BoxGeometry(4.6, 0.4, 0.45);
        rl.rotateY(-ang);
        // the rails sit across the track, not along it
        rl.translate(
          pt.x - Math.sin(ang) * s * 2.1,
          G + 0.5,
          pt.z + Math.cos(ang) * s * 2.1
        );
        add(rl, FUN.rail);
      }
    }

    var carousel = carouselRide(mx - 42, my - 4);
    var wheel = wheelRide(mx + 42, my - 6);
    var cups = cupRide(mx - 2, my + 22);
    var train = trainRide(mx, my);

    // the things of the plaza itself
    var clock = clockTower(mx + 16, my - 33);
    var cart = balloonCart(mx + 66, my + 22);
    archGate(mx - 10, my - 33);
    inflatable(mx - 52, my + 26);
    gameStall(mx + 42, my + 28);
    plazaBench(mx - 76, my - 6, Math.PI / 2);
    plazaBench(mx + 30, my - 33, 0);
    plazaBench(mx - 30, my - 32, 0);
    plazaBench(mx - 24, my + 36, 0);

    // a row of lamp posts along the fence line
    for (i = 0; i < 8; i++) {
      var fx = x0 + 14 + (i % 4) * ((w - 28) / 3);
      var fz = i < 4 ? y0 + 12 : y1 - 12;
      var post = new THREE.CylinderGeometry(0.4, 0.55, 9, 6);
      post.translate(fx, G + 4.5, fz);
      add(post, FUN.steel);
      var bulb = new THREE.SphereGeometry(1.1, 10, 8);
      bulb.translate(fx, G + 9.6, fz);
      add(bulb, FUN.yellow);
    }

    /* -------------------------------------------------------- carousel */

    function carouselRide(cx, cz) {
      var g = new THREE.Group();
      g.position.set(cx, G, cz);

      var plat = new THREE.Mesh(new THREE.CylinderGeometry(19, 19.6, 1.2, 28), mat(FUN.cream));
      plat.position.y = 0.6;
      plat.castShadow = true; plat.receiveShadow = true;
      g.add(plat);

      var pole = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 17, 12), mat(FUN.gold));
      pole.position.y = 8.5;
      pole.castShadow = true;
      g.add(pole);

      // a canopy with painted stripes.  It is kept smaller than the
      // platform, so the horses stand out beyond its edge.
      for (var s = 0; s < 12; s++) {
        var wedge = new THREE.Mesh(
          new THREE.ConeGeometry(16.5, 6, 3, 1, true, s / 12 * Math.PI * 2, Math.PI / 6),
          mat(s % 2 ? FUN.red : FUN.cream)
        );
        wedge.position.y = 14;
        wedge.castShadow = true;
        g.add(wedge);
      }
      var rim = new THREE.Mesh(new THREE.TorusGeometry(16.4, 0.55, 6, 32), mat(FUN.gold));
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 10.8;
      g.add(rim);
      var knob = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 10), mat(FUN.gold));
      knob.position.y = 17.8;
      g.add(knob);

      // the horses, each on a pole that goes up and down
      var horses = [];
      for (var i = 0; i < 6; i++) {
        var holder = new THREE.Group();
        var a = i / 6 * Math.PI * 2;
        holder.position.set(Math.cos(a) * 14.5, 1.8, Math.sin(a) * 14.5);
        holder.rotation.y = -a + Math.PI / 2;
        var horse = new THREE.Mesh(horseGeo(i), new THREE.MeshStandardMaterial({
          vertexColors: true, roughness: 0.65
        }));
        horse.castShadow = true;
        holder.add(horse);
        g.add(holder);
        horses.push({ holder: holder, phase: i / 6 * Math.PI * 2 });
      }

      meshes.push(g);
      return {
        update: function (t) {
          g.rotation.y = t * 0.32;
          for (var i = 0; i < horses.length; i++) {
            var h = horses[i];
            h.holder.position.y = 1.8 + Math.sin(t * 2.1 + h.phase) * 0.7;
          }
        }
      };
    }

    function horseGeo(seed) {
      var p = [];
      var coat = [0xf5f1e4, 0xe6b49b, 0xd8c19a][seed % 3];
      var tack = [FUN.red, FUN.blue, FUN.green][seed % 3];
      function b(w, h, d, x, y, z, hex, rot) {
        var g = new THREE.BoxGeometry(w, h, d);
        if (rot) g.rotateZ(rot);
        g.translate(x, y, z);
        p.push({ geo: g, color: api.rgb(hex) });
      }
      // legs: the front pair reaches forward, the back pair reaches back
      b(0.6, 2.8, 0.6, 1.5, 1.4, 0.5, coat, 0.25);
      b(0.6, 2.8, 0.6, 1.5, 1.4, -0.5, coat, 0.25);
      b(0.6, 2.8, 0.6, -1.5, 1.4, 0.5, coat, -0.25);
      b(0.6, 2.8, 0.6, -1.5, 1.4, -0.5, coat, -0.25);
      // body, neck and head
      b(4.6, 2.0, 1.7, 0, 3.5, 0, coat);
      b(1.8, 2.6, 1.2, 2.2, 4.8, 0, coat, -0.5);
      b(1.7, 1.3, 1.1, 3.5, 5.9, 0, coat, -0.25);
      b(0.9, 0.7, 0.9, 4.3, 5.5, 0, coat);
      b(0.3, 0.6, 0.3, 3.1, 6.6, 0.35, coat);
      b(0.3, 0.6, 0.3, 3.1, 6.6, -0.35, coat);
      // the mane along the neck and the tail behind it
      b(0.35, 2.4, 1.25, 2.5, 5.1, 0, FUN.dark, -0.5);
      b(0.6, 2.8, 0.6, -2.35, 3.9, 0, FUN.dark, -0.35);
      // the saddle it is strapped to
      b(2.0, 0.5, 1.85, 0, 4.55, 0, tack);
      // and the pole it hangs on.  It stops just short of the canopy, so
      // it never comes out through the top of it.
      var pole = new THREE.CylinderGeometry(0.22, 0.22, 7.8, 8);
      pole.translate(0, 3.4, 0);
      p.push({ geo: pole, color: api.rgb(FUN.gold) });
      var geo = api.merge(p);
      geo.scale(1.15, 1.15, 1.15);
      return geo;
    }

    /* ------------------------------------------------------ big wheel */

    function wheelRide(cx, cz) {
      var root = new THREE.Group();
      root.position.set(cx, G, cz);
      root.rotation.y = 0.72;

      var R = 24, AX = 34;
      // the legs it stands on
      for (var s = -1; s <= 1; s += 2) {
        for (var t = -1; t <= 1; t += 2) {
          var leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, AX + 2, 1.4), mat(FUN.steel));
          leg.position.set(s * 3.4, (AX + 2) / 2, t * 3.4);
          leg.castShadow = true;
          root.add(leg);
        }
        var brace = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 9), mat(FUN.steel));
        brace.position.set(s * 3.4, AX * 0.55, 0);
        root.add(brace);
      }

      var pivot = new THREE.Group();
      pivot.position.y = AX;
      root.add(pivot);

      // the two rims
      for (s = -1; s <= 1; s += 2) {
        var rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.5, 6, 40), mat(FUN.steel));
        rim.rotation.y = Math.PI / 2;
        rim.position.x = s * 2.2;
        rim.castShadow = true;
        pivot.add(rim);
      }
      // the spokes
      for (var i = 0; i < 12; i++) {
        var a = i / 12 * Math.PI * 2;
        var sp = new THREE.Mesh(new THREE.BoxGeometry(0.35, R, 0.35), mat(FUN.steel));
        sp.rotation.x = a;
        sp.position.set(0, Math.cos(a) * R / 2, Math.sin(a) * R / 2);
        pivot.add(sp);
      }
      // the cabins, hanging from the rim
      var cabins = [];
      for (i = 0; i < 12; i++) {
        a = i / 12 * Math.PI * 2;
        var hold = new THREE.Group();
        hold.position.set(0, Math.cos(a) * R, Math.sin(a) * R);
        var hanger = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.8, 0.4), mat(FUN.steel));
        hanger.position.y = -0.9;
        hold.add(hanger);
        var cabin = new THREE.Mesh(new THREE.BoxGeometry(3, 2.4, 3), mat(FAIR_COLORS[i % 6]));
        cabin.position.y = -3.1;
        cabin.castShadow = true;
        hold.add(cabin);
        pivot.add(hold);
        cabins.push(hold);
      }

      meshes.push(root);
      return {
        update: function (t) {
          pivot.rotation.x = t * 0.26;
          for (var i = 0; i < cabins.length; i++) {
            cabins[i].rotation.x = -pivot.rotation.x;
          }
        }
      };
    }

    /* ------------------------------------------------------ tea cups */

    function cupRide(cx, cz) {
      var g = new THREE.Group();
      g.position.set(cx, G, cz);

      var plat = new THREE.Mesh(new THREE.CylinderGeometry(15, 15.6, 1, 26), mat(FUN.plaza));
      plat.position.y = 0.5;
      plat.receiveShadow = true;
      g.add(plat);

      var cups = [];
      for (var i = 0; i < 4; i++) {
        var holder = new THREE.Group();
        var a = i / 4 * Math.PI * 2;
        holder.position.set(Math.cos(a) * 8, 1, Math.sin(a) * 8);
        var cup = new THREE.Group();
        var body = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.2, 4.4, 18), mat(FAIR_COLORS[i]));
        body.position.y = 2.3;
        body.castShadow = true;
        cup.add(body);
        var rim = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.35, 6, 18), mat(FUN.cream));
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 4.5;
        cup.add(rim);
        var handle = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.35, 6, 16), mat(FUN.cream));
        handle.rotation.y = Math.PI / 2;
        handle.position.set(4.2, 2.8, 0);
        cup.add(handle);
        var wheel = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.5, 12), mat(FUN.dark));
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(0, 1.1, 3.6);
        cup.add(wheel);
        holder.add(cup);
        g.add(holder);
        cups.push(cup);
      }

      meshes.push(g);
      return {
        update: function (t) {
          g.rotation.y = t * 0.22;
          for (var i = 0; i < cups.length; i++) cups[i].rotation.y = t * 1.7 + i;
        }
      };
    }

    /* ------------------------------------------------ the things of the plaza */

    // the gate of the plaza: an arch with a banner over it
    function archGate(cx, cz) {
      // the two pillars it stands on
      for (var s = -1; s <= 1; s += 2) {
        box(3.4, 13, 3.4, cx + s * 10, G + 6.5, cz, FUN.cream);
        box(4.6, 1.2, 4.6, cx + s * 10, G + 0.6, cz, FUN.plaza);
        box(4.6, 1.2, 4.6, cx + s * 10, G + 12.6, cz, FUN.purple);
      }
      // the arch itself
      var arch = new THREE.TorusGeometry(10, 1.1, 8, 26, Math.PI);
      arch.translate(cx, G + 13, cz);
      add(arch, FUN.purple);
      // the banner that hangs under it
      box(9, 3.4, 0.5, cx, G + 19.4, cz, FUN.blue);
      box(9.4, 0.5, 0.7, cx, G + 21.4, cz, FUN.gold);
      // a little roof on the top of the arch
      var top = new THREE.ConeGeometry(3.2, 3.6, 4);
      top.rotateY(Math.PI / 4);
      top.translate(cx, G + 24.2, cz);
      add(top, FUN.red);
      // a flag on each pillar
      for (s = -1; s <= 1; s += 2) {
        cyl(0.22, 0.22, 5, cx + s * 10, G + 15.4, cz, FUN.steel, 6);
        box(2.8, 1.8, 0.3, cx + s * 10 + s * 1.6, G + 17, cz,
          s > 0 ? FUN.yellow : FUN.pink);
      }
    }

    // a tall clock, the hands of it turn
    function clockTower(cx, cz) {
      var g = new THREE.Group();
      g.position.set(cx, G, cz);

      var body = new THREE.Mesh(new THREE.BoxGeometry(7, 22, 7), mat(FUN.cream));
      body.position.y = 11;
      body.castShadow = true;
      g.add(body);

      var foot = new THREE.Mesh(new THREE.BoxGeometry(9, 1.4, 9), mat(FUN.plaza));
      foot.position.y = 0.7;
      g.add(foot);

      var roof = new THREE.Mesh(new THREE.ConeGeometry(6.4, 7, 4), mat(FUN.purple));
      roof.position.y = 25.5;
      roof.rotation.y = Math.PI / 4;
      roof.castShadow = true;
      g.add(roof);

      var knob = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), mat(FUN.gold));
      knob.position.y = 29.6;
      g.add(knob);

      // a face on each side that can be seen, with its own pair of hands
      var hands = [];
      var faces = [[0, 3.56, 0], [3.56, 0, Math.PI / 2]];
      for (var f = 0; f < faces.length; f++) {
        var fx = faces[f][0], fz = faces[f][1], fy = 17;
        var face = new THREE.Mesh(new THREE.CircleGeometry(2.7, 20), mat(FUN.cream, 0.45));
        face.position.set(fx, fy, fz);
        face.rotation.y = faces[f][2];
        g.add(face);

        var ring = new THREE.Mesh(new THREE.TorusGeometry(2.85, 0.3, 6, 24), mat(FUN.gold));
        ring.position.set(fx, fy, fz);
        ring.rotation.y = faces[f][2];
        g.add(ring);

        var hour = new THREE.Group();
        hour.position.set(fx, fy, fz);
        hour.rotation.y = faces[f][2];
        var minute = new THREE.Group();
        minute.position.set(fx, fy, fz);
        minute.rotation.y = faces[f][2];
        var hh = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.7, 0.22), mat(FUN.dark));
        hh.position.y = 0.72;
        hour.add(hh);
        var mh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.4, 0.22), mat(FUN.dark));
        mh.position.y = 1.1;
        minute.add(mh);
        g.add(hour);
        g.add(minute);
        hands.push({ hour: hour, minute: minute });
      }

      meshes.push(g);
      return {
        update: function (t) {
          for (var i = 0; i < hands.length; i++) {
            hands[i].hour.rotation.z = -t * 0.05;
            hands[i].minute.rotation.z = -t * 0.6;
          }
        }
      };
    }

    // a cart of balloons, they bob about
    function balloonCart(cx, cz) {
      var g = new THREE.Group();
      g.position.set(cx, G, cz);

      var body = new THREE.Mesh(new THREE.BoxGeometry(9, 5, 6), mat(FUN.red));
      body.position.y = 3.4;
      body.castShadow = true;
      g.add(body);
      var stripe = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.9, 6.4), mat(FUN.yellow));
      stripe.position.y = 3.4;
      g.add(stripe);
      var rim = new THREE.Mesh(new THREE.BoxGeometry(9.4, 1, 6.4), mat(FUN.cream));
      rim.position.y = 5.6;
      g.add(rim);

      // the wheels and the handle it is pushed by
      for (var s = -1; s <= 1; s += 2) {
        var wheel = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.6, 12), mat(FUN.dark));
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(s * 2.6, 1.5, 2.4);
        g.add(wheel);
      }
      var handle = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6, 0.5), mat(FUN.wood));
      handle.position.set(-4.6, 4.4, 0);
      handle.rotation.z = 0.32;
      g.add(handle);

      // the balloons, on their strings, floating over the cart
      var balloons = [];
      for (var i = 0; i < 8; i++) {
        var a = i / 8 * Math.PI * 2;
        var h = 9.5 + (i % 3) * 1.5;
        var b = new THREE.Mesh(new THREE.SphereGeometry(1.7, 12, 10), mat(FAIR_COLORS[i % 6]));
        b.scale.set(1, 1.25, 1);
        b.position.set(Math.cos(a) * 2.6, h, Math.sin(a) * 2.2);
        b.castShadow = true;
        var string = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.4, 0.12), mat(FUN.dark));
        string.position.set(0, -2.9, 0);
        b.add(string);
        g.add(b);
        balloons.push({ mesh: b, phase: i / 8 * Math.PI * 2, h: h });
      }

      meshes.push(g);
      return {
        update: function (t) {
          for (var i = 0; i < balloons.length; i++) {
            var bo = balloons[i];
            bo.mesh.position.y = bo.h + Math.sin(t * 1.3 + bo.phase) * 0.6;
            bo.mesh.rotation.z = Math.sin(t * 0.9 + bo.phase) * 0.12;
          }
        }
      };
    }

    // a big inflatable castle with a slide down the side of it
    function inflatable(cx, cz) {
      // the walls of it
      box(24, 6, 14, cx, G + 3, cz, FUN.pink);
      // the round top
      var top = new THREE.SphereGeometry(10, 16, 10);
      top.scale(1.2, 0.66, 0.7);
      top.translate(cx, G + 5.2, cz);
      add(top, FUN.purple);
      // the tubes along the edges
      for (var s = -1; s <= 1; s += 2) {
        var tube = new THREE.CylinderGeometry(1.5, 1.5, 24, 12);
        tube.rotateZ(Math.PI / 2);
        tube.translate(cx, G + 6.2, cz + s * 6.6);
        add(tube, FUN.red);
      }
      // the slide down the front of it
      var slide = new THREE.BoxGeometry(9, 1.2, 13);
      slide.rotateX(0.42);
      slide.translate(cx, G + 3.6, cz + 11.6);
      add(slide, FUN.yellow);
      // the ladder up the back
      var ladder = new THREE.BoxGeometry(7, 1, 6);
      ladder.rotateX(-0.6);
      ladder.translate(cx, G + 3, cz - 9);
      add(ladder, FUN.green);
      // a flag on the top
      cyl(0.25, 0.25, 6, cx, G + 11.5, cz, FUN.steel, 6);
      box(3, 2, 0.3, cx + 1.6, G + 13.2, cz, FUN.blue);
    }

    // a stall with a striped awning and prizes on the counter
    function gameStall(cx, cz) {
      // the counter
      box(18, 3.6, 8, cx, G + 1.8, cz, FUN.wood);
      box(18.6, 0.7, 8.6, cx, G + 3.9, cz, FUN.cream);
      // the four posts that hold the awning up
      for (var s = -1; s <= 1; s += 2) {
        for (var t = -1; t <= 1; t += 2) {
          cyl(0.4, 0.4, 9, cx + s * 8.4, G + 4.5, cz + t * 3.4, FUN.steel, 8);
        }
      }
      // the awning, in stripes
      for (var i = 0; i < 6; i++) {
        var stripe = new THREE.BoxGeometry(3.2, 0.5, 10);
        stripe.rotateX(-0.16);
        stripe.translate(cx - 8 + i * 3.2, G + 9.2, cz);
        add(stripe, i % 2 ? FUN.red : FUN.cream);
      }
      // the prizes on the counter
      for (i = 0; i < 5; i++) {
        var px = cx - 6.5 + i * 3.2;
        if (i % 2) {
          ball(1.1, px, G + 5.4, cz, FAIR_COLORS[i % 6], 1, 1.1, 1);
        } else {
          box(1.6, 1.6, 1.6, px, G + 5.2, cz, FAIR_COLORS[(i + 2) % 6]);
        }
      }
      // a sign over the front
      box(9, 2.2, 0.4, cx, G + 6.6, cz - 3.6, FUN.blue);
    }

    // a bench of the plaza
    function plazaBench(cx, cz, ang) {
      var c = Math.cos(ang), sn = Math.sin(ang);
      function b(w, h, d, lx, ly, lz, hex) {
        var g = new THREE.BoxGeometry(w, h, d);
        g.rotateY(ang);
        g.translate(cx + lx * c + lz * sn, ly, cz - lx * sn + lz * c);
        add(g, hex);
      }
      b(7.6, 0.6, 2.8, 0, G + 2.2, 0, FUN.wood);
      b(7.6, 2.6, 0.5, 0, G + 3.6, -1.2, FUN.wood);
      for (var s = -1; s <= 1; s += 2) {
        b(0.6, 2, 2.6, s * 3, G + 1, 0, FUN.steel);
        b(0.6, 3.4, 0.5, s * 3, G + 3.4, -1.2, FUN.steel);
      }
    }

    /* ---------------------------------------------------------- train */

    function trainRide(cx, cz) {
      var units = [];
      for (var i = 0; i < 3; i++) {
        var g = new THREE.Group();
        var mesh = new THREE.Mesh(i === 0 ? locoGeo() : coachGeo(), new THREE.MeshStandardMaterial({
          vertexColors: true, roughness: 0.6
        }));
        mesh.castShadow = true;
        g.add(mesh);
        meshes.push(g);
        units.push(g);
      }
      return {
        update: function (t) {
          for (var i = 0; i < units.length; i++) {
            var a = t * 0.22 - i * 0.14;
            var pt = trackPoint(a);
            units[i].position.set(pt.x, G + 0.7, pt.z);
            units[i].rotation.y = -trackAngle(a);
          }
        }
      };
    }

    function locoGeo() {
      var p = [];
      function b(w, h, d, x, y, z, hex, rot) {
        var g = new THREE.BoxGeometry(w, h, d);
        if (rot) g.rotateZ(rot);
        g.translate(x, y, z);
        p.push({ geo: g, color: api.rgb(hex) });
      }
      b(11, 3.2, 4.4, 0, 2.6, 0, FUN.red);
      b(4.6, 3.6, 4.2, -2.6, 4.6, 0, FUN.red);
      b(4.2, 1.6, 4.3, -2.6, 5.6, 0, FUN.cream);
      b(2, 2.6, 2, 3.4, 5, 0, FUN.dark);
      b(4.4, 1.4, 4.4, 1.2, 4.4, 0, FUN.yellow);
      for (var s = -1; s <= 1; s += 2) {
        for (var t = -1; t <= 1; t += 2) {
          var wheel = new THREE.CylinderGeometry(1.5, 1.5, 0.8, 12);
          wheel.rotateX(Math.PI / 2);
          wheel.translate(t * 3.4, 1.5, s * 2.2);
          p.push({ geo: wheel, color: api.rgb(FUN.dark) });
        }
      }
      return api.merge(p);
    }

    function coachGeo() {
      var p = [];
      function b(w, h, d, x, y, z, hex) {
        var g = new THREE.BoxGeometry(w, h, d);
        g.translate(x, y, z);
        p.push({ geo: g, color: api.rgb(hex) });
      }
      b(9, 1, 4.4, 0, 2.2, 0, FUN.wood);
      b(9, 2.4, 0.6, 0, 3.2, 2.1, FUN.green);
      b(9, 2.4, 0.6, 0, 3.2, -2.1, FUN.green);
      b(0.6, 2.4, 4.4, 4.4, 3.2, 0, FUN.green);
      b(0.6, 2.4, 4.4, -4.4, 3.2, 0, FUN.green);
      for (var s = -1; s <= 1; s += 2) {
        for (var t = -1; t <= 1; t += 2) {
          var wheel = new THREE.CylinderGeometry(1.3, 1.3, 0.7, 12);
          wheel.rotateX(Math.PI / 2);
          wheel.translate(t * 3, 1.3, s * 2.2);
          p.push({ geo: wheel, color: api.rgb(FUN.dark) });
        }
      }
      return api.merge(p);
    }

    return {
      parts: parts,
      meshes: meshes,
      update: function (t) {
        carousel.update(t);
        wheel.update(t);
        cups.update(t);
        train.update(t);
        clock.update(t);
        cart.update(t);
      }
    };
  }

  return { beach: beach, fair: fair };
})();
