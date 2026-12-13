export function animalMotion(kind: string) {
  switch (kind) {
    case 'dragonfish':
      return `
        float flex=smoothstep(-.115,.23,-position.x);
        float beat=sin(5.1*swimTime+position.x*21.);
        transformed.z+=.053*flex*beat;
        transformed.x+=.014*flex*beat*beat;
        transformed.z+=.009*smoothstep(.034,.078,-position.y)*(1.-smoothstep(.248,.267,position.x))*sin(3.*swimTime+position.y*36.);
      `
    case 'girdle':
      return `
        float wave=swimTime*2.6+position.z*9.;
        float roll=.96*sin(wave*.54)+.33*sin(wave);
        transformed.xy=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*position.xy;
        transformed.x+=.105*sin(wave*.69);
        transformed.y+=.135*sin(wave)+.036*cos(1.64*wave);
        transformed.z*=.79;
      `
    case 'atolla':
      return `
        float pulse=pow(.5+.5*sin(3.8*swimTime),2.);
        float reach=max(0.,-position.y-.012);
        transformed.xz*=1.-(.05+.18*smoothstep(.0,.064,length(position.xz)))*pulse;
        transformed.y+=.017*pulse+.21*position.y*pulse;
        transformed.xz+=reach*(vec2(.13*sin(3.*swimTime-21.*reach),.17*cos(2.7*swimTime-16.*reach))+drift.xz*.45);
      `
    case 'humpback':
      return `
      float stroke = sin(swimTime * 1.06 + .56 * position.x);
      float flex = smoothstep(.1, 6.8, -position.x);
      transformed.y += 1.15 * flex * stroke;
      transformed.x += .28 * flex * stroke * stroke;
      float flipper = smoothstep(1.,4.3,abs(position.z)) * smoothstep(-2.6,-1.8,position.x);
      transformed.y += flipper * .68 * sin(swimTime * .76 + .24*position.z);
    `
    case 'seal':
      return `
      float kick = sin(4.5*swimTime + position.x*4.3);
      float flex = smoothstep(.01,.96,-position.x);
      transformed.z += .16 * flex * kick;
      transformed.x += .039 * flex * kick * kick;
      transformed.y += .066*smoothstep(.17,.38,abs(position.z))*cos(2.9*swimTime);
      transformed.y += .034*smoothstep(.31,.75,position.x)*sin(1.7*swimTime);
    `
    case 'octopus':
      return `
      float reach = length(position.xz);
      float curl = smoothstep(.15,.67,reach);
      float phase = swimTime*1.81 - reach*12. + dot(normalize(position.xz+vec2(.0001)),vec2(4.,3.5));
      transformed.xz += vec2(-position.z,position.x)*curl*.093*sin(phase);
      transformed.y += curl*(.039+.039*cos(phase*1.61));
      transformed.y += .012*smoothstep(-.13,.21,position.y)*sin(3.*swimTime);
    `
    default:
      return ''
  }
}

export function animalSkin(kind: string) {
  switch (kind) {
    case 'humpback':
      return `
      float pleats = smoothstep(-.85,.13,hide.x)*smoothstep(.0,.36,-hide.y);
      float ridge = sin(42.*hide.z/(1.48-.145*hide.x)+.3*flecks);
      diffuseColor.rgb *= 1.-.36*pleats*smoothstep(.46,.97,ridge);
      float white = smoothstep(1.54,1.83,abs(hide.z)+.16*grain.r)*smoothstep(-2.8,-1.9,hide.x);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.69,.76,.74)*pigment,white);
      float scars = smoothstep(.93,.976,sin(13.*hide.x+6.*hide.y+2.*flecks));
      diffuseColor.rgb += vec3(.06,.064,.063)*scars*smoothstep(.59,.78,grain.r);
    `
    case 'seal':
      return `
      float spots = texture2D(swell,grainUV*2.9+.07*grain.r).r;
      float fur = texture2D(swell,grainUV*vec2(3.,13.)).g;
      float mask = 1.-smoothstep(.38,.65,hide.x);
      diffuseColor.rgb *= 1.+mask*(.15-.68*smoothstep(.55,.74,spots)+.22*(fur-.5));
    `
    case 'octopus':
      return `
      float freckles = texture2D(swell,grainUV*6.1+.13*grain.r).r;
      float mantle = smoothstep(-.12,-.07,hide.y);
      float skin = smoothstep(.4,.6,grain.r+.19*(flecks-.5)+.13*(freckles-.5));
      diffuseColor.rgb *= .64+.29*freckles+.55*skin;
      diffuseColor.rgb += vec3(.29,.15,.082)*mantle*smoothstep(.65,.82,freckles)*skin;
    `
    case 'fish':
    case 'sprat':
      return `
      #if NUM_SPOT_LIGHTS > 0
        vec3 eyeRay = spotLights[0].position + vViewPosition;
        float beamEye = smoothstep(spotLights[0].coneCos,spotLights[0].penumbraCos,
          dot(normalize(eyeRay),spotLights[0].direction));
        float glintEye = 1.-smoothstep(.005,.018+min(.022,edge),eye);
        diffuseColor.rgb += vec3(.46,.87,.63)*glintEye*beamEye*min(1.,spotLights[0].color.g)
          *smoothstep(8.,28.,-world.y)*(1.-smoothstep(5.,12.,length(eyeRay)));
      #endif
    `
    default:
      return ''
  }
}
