// Made by finish.mjs: TeaVM's loader (Apache License 2.0), with the small functions that it would make from text.
const KNOWN = {
"[\"constructor\",\"return function Compiler$generateWebAssembly$lambda$_22_0(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function Compiler$generateWebAssembly$lambda$_22_0(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function Compiler(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function Compiler(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function CompilerLib(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function CompilerLib(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function ExtensionGuest(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function ExtensionGuest(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function GuestBridge(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function GuestBridge(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function GuestPolicyProvider$ProxyConsumer(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function GuestPolicyProvider$ProxyConsumer(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function GuestResourceTransformer$Host(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function GuestResourceTransformer$Host(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function GuestResourceTransformer(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function GuestResourceTransformer(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function GuestSubstitutionRule(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function GuestSubstitutionRule(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function HostAnnotated(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function HostAnnotated(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function HostAnnotation(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function HostAnnotation(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function HostClass(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function HostClass(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function HostElement(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function HostElement(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function HostEnvironment(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function HostEnvironment(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function HostField(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function HostField(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function HostGenericArray(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function HostGenericArray(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function HostMember(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function HostMember(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function HostMethod(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function HostMethod(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function HostParameter(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function HostParameter(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function HostParameterizedType(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function HostParameterizedType(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function HostResource(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function HostResource(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function HostTypeArgument(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function HostTypeArgument(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function HostTypeVariable(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function HostTypeVariable(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function HostValue(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function HostValue(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function JavaDiagnostic(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function JavaDiagnostic(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function JavaObject(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function JavaObject(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function ListenerRegistration(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function ListenerRegistration(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function Main(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function Main(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function TeaVMDiagnostic(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function TeaVMDiagnostic(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function Worker$_init_$lambda$_0_0(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function Worker$_init_$lambda$_0_0(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function Worker$compileAll$lambda$_3_0(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function Worker$compileAll$lambda$_3_0(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function Worker$compileAll$lambda$_3_1(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function Worker$compileAll$lambda$_3_1(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function Worker$compileAll$lambda$_3_2(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function Worker$compileAll$lambda$_3_2(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function Worker$doCompile$lambda$_8_0(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function Worker$doCompile$lambda$_8_0(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function Worker$downloadFile$lambda$_17_0(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function Worker$downloadFile$lambda$_17_0(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function Worker$generateWebAssembly$lambda$_14_0(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function Worker$generateWebAssembly$lambda$_14_0(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function Worker$generateWebAssembly$lambda$_14_1(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function Worker$generateWebAssembly$lambda$_14_1(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function Worker$lambda$downloadFile$0$lambda$_21_1(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function Worker$lambda$downloadFile$0$lambda$_21_1(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function Worker$loadTeaVMClasslib$lambda$_16_0(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function Worker$loadTeaVMClasslib$lambda$_16_0(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"constructor\",\"return function XMLHttpRequest$onComplete$lambda$_23_0(marker, javaObject) {\\n    return constructor.call(this, marker, javaObject);\\n}\\n\"]": function (constructor) {return function XMLHttpRequest$onComplete$lambda$_23_0(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}

},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"p29\",\"p30\",\"p31\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, p31]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, p31) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, p31]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"p29\",\"p30\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"p29\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9, p10) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"return [p1, p2, p3, p4, p5, p6, p7, p8, p9]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8, p9) {return [p1, p2, p3, p4, p5, p6, p7, p8, p9]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"return [p1, p2, p3, p4, p5, p6, p7, p8]\"]": function (p1, p2, p3, p4, p5, p6, p7, p8) {return [p1, p2, p3, p4, p5, p6, p7, p8]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"return [p1, p2, p3, p4, p5, p6, p7]\"]": function (p1, p2, p3, p4, p5, p6, p7) {return [p1, p2, p3, p4, p5, p6, p7]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"return [p1, p2, p3, p4, p5, p6]\"]": function (p1, p2, p3, p4, p5, p6) {return [p1, p2, p3, p4, p5, p6]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"return [p1, p2, p3, p4, p5]\"]": function (p1, p2, p3, p4, p5) {return [p1, p2, p3, p4, p5]
},
"[\"p1\",\"p2\",\"p3\",\"p4\",\"return [p1, p2, p3, p4]\"]": function (p1, p2, p3, p4) {return [p1, p2, p3, p4]
},
"[\"p1\",\"p2\",\"p3\",\"return [p1, p2, p3]\"]": function (p1, p2, p3) {return [p1, p2, p3]
},
"[\"p1\",\"p2\",\"return [p1, p2]\"]": function (p1, p2) {return [p1, p2]
},
"[\"p1\",\"return [p1]\"]": function (p1) {return [p1]
},
"[\"rethrowJavaAsJs\",\"checkAlive\",\"fn\",\"return function() {\\n    checkAlive();\\n    try {\\n        return fn();\\n    } catch (e) {\\n        rethrowJavaAsJs(e);\\n    }\\n};\"]": function (rethrowJavaAsJs, checkAlive, fn) {return function() {
    checkAlive();
    try {
        return fn();
    } catch (e) {
        rethrowJavaAsJs(e);
    }
};
},
"[\"rethrowJavaAsJs\",\"checkAlive\",\"fn\",\"return function() {\\n    checkAlive();\\n    try {\\n        return fn(this);\\n    } catch (e) {\\n        rethrowJavaAsJs(e);\\n    }\\n};\"]": function (rethrowJavaAsJs, checkAlive, fn) {return function() {
    checkAlive();
    try {
        return fn(this);
    } catch (e) {
        rethrowJavaAsJs(e);
    }
};
},
"[\"rethrowJavaAsJs\",\"checkAlive\",\"fn\",\"return function(p0) {\\n    checkAlive();\\n    try {\\n        return fn(p0);\\n    } catch (e) {\\n        rethrowJavaAsJs(e);\\n    }\\n};\"]": function (rethrowJavaAsJs, checkAlive, fn) {return function(p0) {
    checkAlive();
    try {
        return fn(p0);
    } catch (e) {
        rethrowJavaAsJs(e);
    }
};
},
"[\"rethrowJavaAsJs\",\"checkAlive\",\"fn\",\"return function(p1) {\\n    checkAlive();\\n    try {\\n        return fn(this, p1);\\n    } catch (e) {\\n        rethrowJavaAsJs(e);\\n    }\\n};\"]": function (rethrowJavaAsJs, checkAlive, fn) {return function(p1) {
    checkAlive();
    try {
        return fn(this, p1);
    } catch (e) {
        rethrowJavaAsJs(e);
    }
};
},
"[\"rethrowJavaAsJs\",\"checkAlive\",\"fn\",\"return function(p1, p2) {\\n    checkAlive();\\n    try {\\n        return fn(this, p1, p2);\\n    } catch (e) {\\n        rethrowJavaAsJs(e);\\n    }\\n};\"]": function (rethrowJavaAsJs, checkAlive, fn) {return function(p1, p2) {
    checkAlive();
    try {
        return fn(this, p1, p2);
    } catch (e) {
        rethrowJavaAsJs(e);
    }
};
},
"[\"rethrowJavaAsJs\",\"checkAlive\",\"fn\",\"return function(p1, p2, p3, p4, p5, p6, p7) {\\n    checkAlive();\\n    try {\\n        return fn(this, p1, p2, p3, p4, p5, p6, p7);\\n    } catch (e) {\\n        rethrowJavaAsJs(e);\\n    }\\n};\"]": function (rethrowJavaAsJs, checkAlive, fn) {return function(p1, p2, p3, p4, p5, p6, p7) {
    checkAlive();
    try {
        return fn(this, p1, p2, p3, p4, p5, p6, p7);
    } catch (e) {
        rethrowJavaAsJs(e);
    }
};
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"p29\",\"p30\",\"p31\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, p31);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, p31) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, p31);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"p29\",\"p30\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"p29\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8, p9) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8, p9);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7, p8) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7, p8);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6, p7);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6, p7) {try {
    return new constructor(p1, p2, p3, p4, p5, p6, p7);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5, p6);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5, p6) {try {
    return new constructor(p1, p2, p3, p4, p5, p6);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"try {\\n    return new constructor(p1, p2, p3, p4, p5);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4, p5) {try {
    return new constructor(p1, p2, p3, p4, p5);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"p4\",\"try {\\n    return new constructor(p1, p2, p3, p4);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3, p4) {try {
    return new constructor(p1, p2, p3, p4);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"p3\",\"try {\\n    return new constructor(p1, p2, p3);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2, p3) {try {
    return new constructor(p1, p2, p3);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"p2\",\"try {\\n    return new constructor(p1, p2);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1, p2) {try {
    return new constructor(p1, p2);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"p1\",\"try {\\n    return new constructor(p1);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor, p1) {try {
    return new constructor(p1);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"constructor\",\"try {\\n    return new constructor();\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, constructor) {try {
    return new constructor();
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"p29\",\"p30\",\"p31\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, p31);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, p31) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, p31);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"p29\",\"p30\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"p29\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8, p9) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8, p9);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7, p8);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7, p8) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7, p8);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6, p7);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6, p7) {try {
    return fn(p1, p2, p3, p4, p5, p6, p7);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"try {\\n    return fn(p1, p2, p3, p4, p5, p6);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5, p6) {try {
    return fn(p1, p2, p3, p4, p5, p6);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"try {\\n    return fn(p1, p2, p3, p4, p5);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4, p5) {try {
    return fn(p1, p2, p3, p4, p5);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"p4\",\"try {\\n    return fn(p1, p2, p3, p4);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3, p4) {try {
    return fn(p1, p2, p3, p4);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"p3\",\"try {\\n    return fn(p1, p2, p3);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2, p3) {try {
    return fn(p1, p2, p3);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"p2\",\"try {\\n    return fn(p1, p2);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1, p2) {try {
    return fn(p1, p2);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"p1\",\"try {\\n    return fn(p1);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn, p1) {try {
    return fn(p1);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"fn\",\"try {\\n    return fn();\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, fn) {try {
    return fn();
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"p29\",\"p30\",\"p31\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, p31)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, p31);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, p31) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, p31)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, p31);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"p29\",\"p30\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"p29\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9, p10)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9, p10);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8, p9) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8, p9)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8, p9);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7, p8) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7, p8)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7, p8);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6, p7)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6, p7) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6, p7)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6, p7);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5, p6)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5, p6);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5, p6) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5, p6)
        : getGlobalName(method)(p1, p2, p3, p4, p5, p6);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4, p5)\\n        : getGlobalName(method)(p1, p2, p3, p4, p5);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4, p5) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4, p5)
        : getGlobalName(method)(p1, p2, p3, p4, p5);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"p4\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3, p4)\\n        : getGlobalName(method)(p1, p2, p3, p4);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3, p4) {try {
    return instance !== null
        ? instance[method](p1, p2, p3, p4)
        : getGlobalName(method)(p1, p2, p3, p4);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"p3\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2, p3)\\n        : getGlobalName(method)(p1, p2, p3);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2, p3) {try {
    return instance !== null
        ? instance[method](p1, p2, p3)
        : getGlobalName(method)(p1, p2, p3);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"p2\",\"try {\\n    return instance !== null\\n        ? instance[method](p1, p2)\\n        : getGlobalName(method)(p1, p2);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1, p2) {try {
    return instance !== null
        ? instance[method](p1, p2)
        : getGlobalName(method)(p1, p2);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"p1\",\"try {\\n    return instance !== null\\n        ? instance[method](p1)\\n        : getGlobalName(method)(p1);\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method, p1) {try {
    return instance !== null
        ? instance[method](p1)
        : getGlobalName(method)(p1);
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"rethrowJsAsJava\",\"getGlobalName\",\"instance\",\"method\",\"try {\\n    return instance !== null\\n        ? instance[method]()\\n        : getGlobalName(method)();\\n} catch (e) {\\n    rethrowJsAsJava(e);\\n}\"]": function (rethrowJsAsJava, getGlobalName, instance, method) {try {
    return instance !== null
        ? instance[method]()
        : getGlobalName(method)();
} catch (e) {
    rethrowJsAsJava(e);
}
},
"[\"return Array;\"]": function () {return Array;
},
"[\"return Int8Array;\"]": function () {return Int8Array;
},
"[\"return Promise;\"]": function () {return Promise;
},
"[\"return []\"]": function () {return []
},
"[\"return performance;\"]": function () {return performance;
},
"[\"wrapCallFromJavaToJs\",\"__this__\",\"obj\",\"return obj[__this__]!==void 0;\"]": function (wrapCallFromJavaToJs, __this__, obj) {return obj[__this__]!==void 0;
},
"[\"wrapCallFromJavaToJs\",\"__this__\",\"obj\",\"return obj[__this__];\"]": function (wrapCallFromJavaToJs, __this__, obj) {return obj[__this__];
},
"[\"wrapCallFromJavaToJs\",\"__this__\",\"obj\",\"value\",\"return obj[__this__]=value;\"]": function (wrapCallFromJavaToJs, __this__, obj, value) {return obj[__this__]=value;
},
"[\"wrapCallFromJavaToJs\",\"__this__\",\"return __this__;\"]": function (wrapCallFromJavaToJs, __this__) {return __this__;
},
"[\"wrapCallFromJavaToJs\",\"array\",\"return array;\"]": function (wrapCallFromJavaToJs, array) {return array;
},
"[\"wrapCallFromJavaToJs\",\"body\",\"return new Made('wrapCallFromJavaToJs', body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, body) {return new Made('wrapCallFromJavaToJs', body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"name\",\"return Symbol(name);\"]": function (wrapCallFromJavaToJs, name) {return Symbol(name);
},
"[\"wrapCallFromJavaToJs\",\"number\",\"return number;\"]": function (wrapCallFromJavaToJs, number) {return number;
},
"[\"wrapCallFromJavaToJs\",\"obj\",\"return typeof obj=='undefined';\"]": function (wrapCallFromJavaToJs, obj) {return typeof obj=='undefined';
},
"[\"wrapCallFromJavaToJs\",\"object\",\"return object.toString();\"]": function (wrapCallFromJavaToJs, object) {return object.toString();
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, body) {return new Made('wrapCallFromJavaToJs', p1, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, body) {return new Made('wrapCallFromJavaToJs', p1, p2, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"p29\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"p29\",\"p30\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"p1\",\"p2\",\"p3\",\"p4\",\"p5\",\"p6\",\"p7\",\"p8\",\"p9\",\"p10\",\"p11\",\"p12\",\"p13\",\"p14\",\"p15\",\"p16\",\"p17\",\"p18\",\"p19\",\"p20\",\"p21\",\"p22\",\"p23\",\"p24\",\"p25\",\"p26\",\"p27\",\"p28\",\"p29\",\"p30\",\"p31\",\"body\",\"return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, p31, body).bind(this, wrapCallFromJavaToJs);\"]": function (wrapCallFromJavaToJs, p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, p31, body) {return new Made('wrapCallFromJavaToJs', p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12, p13, p14, p15, p16, p17, p18, p19, p20, p21, p22, p23, p24, p25, p26, p27, p28, p29, p30, p31, body).bind(this, wrapCallFromJavaToJs);
},
"[\"wrapCallFromJavaToJs\",\"return Object.create(null);\"]": function (wrapCallFromJavaToJs) {return Object.create(null);
},
"[\"wrapCallFromJavaToJs\",\"size\",\"return new Array(size);\"]": function (wrapCallFromJavaToJs, size) {return new Array(size);
},
"[\"wrapCallFromJavaToJs\",\"str\",\"return str;\"]": function (wrapCallFromJavaToJs, str) {return str;
},
"[\"wrapCallFromJavaToJs\",\"value\",\"return value;\"]": function (wrapCallFromJavaToJs, value) {return value;
}
};
function Made(...parts) {
  const known = KNOWN[JSON.stringify(parts)];
  // This one has the name of the program's own class in it.
  if (!known && parts.length === 2 && parts[0] === "constructor" && /^return function [\w$]+\(marker, javaObject\) \{\s*return constructor\.call\(this, marker, javaObject\);\s*\}\s*$/.test(parts[1]))
    return (constructor) => function (marker, javaObject) { return constructor.call(this, marker, javaObject); };
  const name = parts.length === 1 && /^return ([A-Za-z_$][\w$]*);$/.exec(parts[0])?.[1];
  if (!known && name) return () => globalThis[name];
  if (!known) throw new Error("NOT IN TABLE");
  return known;
}
var n=new Map;var l=/.+:wasm-function\[[0-9]+]:0x([0-9a-f]+).*/;function D(e){let t=n.get(e);if(typeof t==="undefined"){t=new Made("return "+e+";");n.set(e,t)}return t()}function O(e,t){new Made("value",e+" = value;")(t)}function k(e,t,n,r){const o={exports:null,userExports:t,stackDeobfuscator:null,killedWithCode:null,onExit:r??null};if(!n){a(e)}s(e);i(e);u(e,o);f(e,o);p(e,o,n);e.teavmMath=Math;return{supplyExports(e){o.exports=e},supplyStackDeobfuscator(e){o.stackDeobfuscator=e},get killedWithCode(){return o.killedWithCode}}}var _=Symbol("javaException");var t=class extends Error{exitCode;constructor(e){super("TeaVM module was terminated with exit code "+e);this.name="TeaVMExitError";this.exitCode=e}};function I(e){return new t(e.killedWithCode)}function P(e){if(e.killedWithCode!==null){throw I(e)}}var R=class extends Error{#context;[_];constructor(e,t){super();this.#context=e;this[_]=t;e.exports["teavm.setJsException"](t,this)}get message(){if(this.#context.killedWithCode!==null){return"(could not fetch message, module was terminated)"}const e=this.#context.exports["teavm.exceptionMessage"];const t=this.#context.exports["teavm.stringToJs"];if(typeof e==="function"&&typeof t==="function"){const n=e(this[_]);if(n!=null){return t(n)}}return"(could not fetch message)"}};function a(e){e["wasm:js-string"]={fromCharCode:e=>String.fromCharCode(e),fromCharCodeArray:()=>{throw new Error("Not supported")},intoCharCodeArray:()=>{throw new Error("Not supported")},concat:(e,t)=>e+t,charCodeAt:(e,t)=>e.charCodeAt(t),length:e=>e.length,substring:(e,t,n)=>e.substring(t,n)}}function s(e){e.teavmDate={currentTimeMillis:()=>(new Date).getTime(),dateToString:e=>new Date(e).toString(),getYear:e=>new Date(e).getFullYear(),setYear(e,t){const n=new Date(e);n.setFullYear(t);return n.getTime()},getMonth:e=>new Date(e).getMonth(),setMonth(e,t){const n=new Date(e);n.setMonth(t);return n.getTime()},getDate:e=>new Date(e).getDate(),setDate(e,t){const n=new Date(e);n.setDate(t);return n.getTime()},create:(e,t,n,r,o,a)=>new Date(e,t,n,r,o,a).getTime(),createFromUTC:(e,t,n,r,o,a)=>Date.UTC(e,t,n,r,o,a)}}function i(e){let t="";let n="";e.teavmConsole={putcharStderr(e){if(e===10){console.error(t);t=""}else{t+=String.fromCharCode(e)}},putcharStdout(e){if(e===10){console.log(n);n=""}else{n+=String.fromCharCode(e)}}}}function J(e,t){return(e-1>>t)+1<<t}async function A(u,e,t,n){const r=e.memory??{};const o=t?M(t):{};let f=r.external;const a=e.stack??2*(1<<20);let s=o.dataSize??0;let l=0;for(const b of n){const w=S(b.wasmModule);const g=w.memorySize??0;const v=w.memoryAlignment??1;const x=w.tableSize??0;const k=w.tableAlignment??1;if(g>0){s=J(s,v);b.memoryOffset=s;s+=g}if(x>0){l=J(l,k);b.tableOffset=l;l+=x}}let p=-1;let m=-1;let d=-1;if(n.length>0){s=J(s,4);p=s;m=s;s+=a;s=J(s,4);d=s}let i=r.maxSize;s=J(s,8);const c=s;if(!f){const A=o.min??0;s+=A;s=Math.max(s,r.minSize??0);const W=r.shared??o.shared??false;i??=(1<<31)-1|0;const C=Math.max(A,n.length===0?1:256);const j=W?C:(i-1>>16)+1;f=new WebAssembly.Memory({shared:W,initial:C,maximum:j})}const h=l>0?new WebAssembly.Table({initial:l,element:"anyfunc"}):null;u.env={memory:f};u.teavmMemory={linearMemory(){return f.buffer},notifyHeapResized:r.onResize??function(){},heapOffset:new WebAssembly.Global({value:"i32",mutable:false},c),maxSize:new WebAssembly.Global({value:"i32",mutable:false},i)};const y={malloc:null,free:null,realloc:null};await Promise.all(n.map(async({name:e,wasmModule:n,jsLoader:t,tableOffset:r,memoryOffset:o})=>{const a=await t({wasmMemory:f,instantiateWasm(e,t){e.env={memory:f,malloc:e=>y.malloc(e),free:e=>y.free(e),realloc:(e,t)=>y.realloc(e,t),__indirect_function_table:h,__memory_base:new WebAssembly.Global({value:"i32",mutable:false},o??0),__table_base:new WebAssembly.Global({value:"i32",mutable:false},r??0),__stack_pointer:new WebAssembly.Global({value:"i32",mutable:true},p)};e["GOT.mem"]={__stack_low:new WebAssembly.Global({value:"i32",mutable:true},m),__stack_high:new WebAssembly.Global({value:"i32",mutable:true},d)};WebAssembly.instantiate(n,e).then(t)}});const s={};for(const{name:l,kind:i}of WebAssembly.Module.exports(n)){if(i==="function"){const c=a["_"+l];if(typeof c==="function"){s[l]=c}}}u[e]=s}));return y}var c=class{ptr=0;array;constructor(e){this.array=e}readVarInt(){let e=0;let t=0;while(true){const n=this.array[this.ptr++];e|=(n&127)<<t;if((n&128)===0){return e}t+=7}}};function S(e){const t=WebAssembly.Module.customSections(e,"dylink.0");if(t.length!==1){return{}}const n=new c(new Int8Array(t[0]));const r={};while(n.ptr<n.array.length){const o=n.array[n.ptr++];const a=n.ptr+n.readVarInt();switch(o){case 1:r.memorySize=n.readVarInt();r.memoryAlignment=n.readVarInt();r.tableSize=n.readVarInt();r.tableAlignment=n.readVarInt();break}n.ptr=a}return r}function u(e,a){const o=new FinalizationRegistry(e=>{if(a.killedWithCode!==null){return}const t=e.ref.deref();const n=a.exports["teavm.reportGarbageCollectedValue"];if(t!==void 0&&typeof n!=="undefined"){n(e.queue,t)}});const s=new FinalizationRegistry(e=>{o.unregister(e)});const n=new FinalizationRegistry(e=>{if(a.killedWithCode!==null){return}const t=a.exports?.["teavm.reportGarbageCollectedString"];if(typeof t==="function"){t(e)}});e.teavm={createWeakRef(e,t,n){const r=new WeakRef(e);if(n!==null){o.register(e,{ref:new WeakRef(t),queue:n},r);s.register(t,r,r)}return r},clearWeakRef(e){if(e!==null){o.unregister(e);s.unregister(e)}},deref:e=>{const t=e.deref();return t!==void 0?t:null},createStringWeakRef(e,t){n.register(e,t);return new WeakRef(e)},stringDeref:e=>e.deref(),takeStackTrace(r){const e="";const t=[];for(const n of e.split("\n")){const o=l.exec(n);if(o!==null&&o.length>=2){t.push(parseInt(o[1],16))}}return{getStack(){let n;if(a.stackDeobfuscator){try{n=a.stackDeobfuscator(t)}catch(e){console.warn("Could not deobfuscate stack",e)}}if(!n){n=t.map(e=>({className:"java.lang.Throwable$FakeClass",method:"fakeMethod",file:"Throwable.java",line:e}))}else if(r!==null){if(n.length>0&&n[0].className==="java.lang.Throwable"&&n[0].method==="fillInStackTrace"){n.shift()}let t=-1;for(let e=0;e<n.length;++e){if(n[e].method!=="<init>"){break}if(n[e].className===r){t=e+1;break}}if(t>=0){n.splice(0,t)}}return n}}},decorateException(e){new R(a,e)},kill(e){if(a.killedWithCode!==null){return}a.killedWithCode=e;if(a.onExit!==null){a.onExit(e)}}}}function f(e,o){e.teavmAsync={offer(e,t,n){const r=Math.max(0,n-Date.now());return setTimeout(()=>{if(o.killedWithCode!==null){return}try{t(e)}catch(e){if(o.killedWithCode===null){throw e}}},r)},kill(e){clearTimeout(e)}}}function M(e){const t=WebAssembly.Module.customSections(e,"teavm.memoryRequirements");if(t.length!==1){return{}}return JSON.parse((new TextDecoder).decode(t[0]))}function p(t,s,e){const l=Symbol("javaObject");const i=Symbol("functions");const o=Symbol("functionOrigin");const c=Symbol("wrapperCallMarker");const a=new WeakMap;const r=new WeakMap;const u=new Map;const f=new FinalizationRegistry(e=>u.delete(e));const n=new WeakMap;let p=2463534242;const m=()=>{let e=p;e^=e<<13;e^=e>>>17;e^=e<<5;p=e;return e};function d(e){return e}function h(t){let n="";const e=t.charAt(0);n+=y(e)?e:"_";for(let e=1;e<t.length;++e){const r=t.charAt(e);n+=b(r)?r:"_"}return n}function y(e){return e>="A"&&e<="Z"||e>="a"&&e<="z"||e==="_"||e==="$"}function b(e){return y(e)||e>="0"&&e<="9"}function w(e,t,n){if(e===null){O(t,n)}else{e[t]=n}}function g(t){if(t instanceof WebAssembly.Exception){const n=s.exports["teavm.javaException"];const r=s.exports["teavm.getJsException"];if(t.is(n)){const o=t.getArg(n,0);const a=k(o);if(a!==null){return a}let e=r(o);if(typeof e==="undefined"){e=new R(s,o)}return e}}return t}function v(e){if(_ in e){return e[_]}else{return s.exports["teavm.js.wrapException"](e)}}function x(e){s.exports["teavm.js.throwException"](v(e));throw e}function k(e){return s.exports["teavm.js.extractException"](e)}function A(e){if(s.killedWithCode!==null){throw I(s)}throw g(e)}const W=()=>P(s);function C(e,t){try{return e!==null?e[t]:D(t)}catch(e){x(e)}}function j(t,e){const n=[];const r=[];for(let e=0;e<t.length;++e){const a="p"+e;n.push(a);r.push(a)}if(e){const s=r.length-1;r[s]="..."+r[s]}const o=r.join(", ");return new Made("rethrowJavaAsJs","checkAlive","fn",`return function(${o}) {
    checkAlive();
    try {
        return fn(${n.join(", ")});
    } catch (e) {
        rethrowJavaAsJs(e);
    }
};`)(A,W,t)}function J(e,t){return new Made("constructor",`return function ${e}(marker, javaObject) {
    return constructor.call(this, marker, javaObject);
}
`)(t)}t.teavmJso={stringBuiltinsSupported:()=>e,isUndefined:e=>typeof e==="undefined",emptyArray:()=>[],appendToArray:(e,t)=>e.push(t),unwrapBoolean:e=>e?1:0,wrapBoolean:e=>!!e,getProperty:C,setProperty:w,setPropertyPure:w,global(e){try{return D(e)}catch(e){x(e)}},createClass(e,t,r){e=h(e??"JavaObject");let o;const n=J(e,function e(t,n){if(t===c){o.call(this,n)}else if(r===null){throw new Error("This class can't be instantiated directly")}else{P(s);try{return r.apply(null,arguments)}catch(e){A(e)}}});if(t===null){o=function(e){this[l]=e;this[i]=null}}else{o=function(e){t.call(this,e)}}n.prototype=Object.create(t?t.prototype:Object.prototype);n.prototype.constructor=n;const a=J(e,function(e){return n.call(this,c,e)});a[c]=n;a.prototype=n.prototype;return a},exportClass(e){return e[c]},defineMethod(e,t,n,r){const o=[];const a=[];for(let e=1;e<n.length;++e){const l="p"+e;o.push(l);a.push(l)}if(r){const i=a.length-1;a[i]="..."+a[i]}const s=a.join(", ");e.prototype[t]=new Made("rethrowJavaAsJs","checkAlive","fn",`return function(${s}) {
    checkAlive();
    try {
        return fn(${["this",...o].join(", ")});
    } catch (e) {
        rethrowJavaAsJs(e);
    }
};`)(A,W,n)},defineStaticMethod(e,t,n,r){e[t]=j(n,r)},defineFunction:j,defineProperty(e,t,n,r){const o={get(){P(s);try{return n(this)}catch(e){A(e)}}};if(r!==null){o.set=function(e){P(s);try{r(this,e)}catch(e){A(e)}}}Object.defineProperty(e.prototype,t,o)},defineStaticProperty(e,t,n,r){const o={get(){P(s);try{return n()}catch(e){A(e)}}};if(r!==null){o.set=function(e){P(s);try{r(e)}catch(e){A(e)}}}Object.defineProperty(e,t,o)},javaObjectToJS(e,t){if(e===null){return null}const n=a.get(e);if(typeof n!="undefined"){const o=n.deref();if(typeof o!=="undefined"){return o}}const r=new t(e);a.set(e,new WeakRef(r));return r},unwrapJavaObject(e){return e[l]},asFunction(e,t){if(e===null||e===void 0){return null}let n=e[i];if(n===null){n=Object.create(null);e[i]=n}let r=n[t];if(typeof r!=="function"){r=function(){return e[t].apply(e,arguments)};r[o]=e;n[t]=r}return r},functionAsObject(t,e){if(t===null||t===void 0){return null}const n=t[o];if(typeof n!=="undefined"){const r=n[i];if(r!==void 0&&r[e]===t){return n}}return{[e]:function(...e){try{return t(...e)}catch(e){A(e)}}}},wrapObject(t){if(t===null){return null}if(typeof t==="object"||typeof t==="function"||typeof t==="symbol"){const n=t;let e=n[l];if(typeof e==="object"){return e}e=r.get(t)?.deref();if(e!==void 0){return e}e=s.exports["teavm.jso.createWrapper"](t);r.set(t,new WeakRef(e));return e}else{let e=u.get(t)?.deref();if(e!==void 0){return e}e=s.exports["teavm.jso.createWrapper"](t);u.set(t,new WeakRef(e));f.register(e,t);return e}},isPrimitive:(e,t)=>typeof e===t||e===null,instanceOf:(e,t)=>e instanceof t,instanceOfOrNull:(e,t)=>e===null||e instanceof t,sameRef:(e,t)=>e===t,hashCode:t=>{if(typeof t==="object"||typeof t==="function"||typeof t==="symbol"){let e=n.get(t);if(typeof e==="number"){return e}e=m();n.set(t,e);return e}else if(typeof t==="number"){return t|0}else if(typeof t==="bigint"){return Number(BigInt.asIntN(32,t))}else if(typeof t==="boolean"){return t?1:0}else{return 0}},apply:(e,t,n)=>{try{if(e===null){const r=D(t);return r(...n)}else{return e[t](...n)}}catch(e){x(e)}},concatArray:(e,t)=>[...e,...t],getJavaException:e=>e[_],getJSException:e=>{const t=s.exports["teavm.getJsException"];return t(e)},jsExports:()=>s.userExports};for(const F of["wrapByte","wrapShort","wrapChar","wrapInt","wrapLong","wrapFloat","wrapDouble","unwrapByte","unwrapShort","unwrapChar","unwrapInt","unwrapLong","unwrapFloat","unwrapDouble"]){t.teavmJso[F]=d}function S(e){try{return e()}catch(e){x(e)}}const M=[];for(let e=0;e<32;++e){const T=M.length===0?"":M.join(", ");const E=[...M,"body"].join(", ");t.teavmJso["createFunction"+e]=new Made("wrapCallFromJavaToJs",...M,"body",`return new Made('wrapCallFromJavaToJs', ${E}).bind(this, wrapCallFromJavaToJs);`).bind(null,S);t.teavmJso["bindFunction"+e]=(e,...t)=>e.bind(null,...t);t.teavmJso["callFunction"+e]=new Made("rethrowJsAsJava","fn",...M,`try {
    return fn(${T});
} catch (e) {
    rethrowJsAsJava(e);
}`).bind(null,x);t.teavmJso["callMethod"+e]=new Made("rethrowJsAsJava","getGlobalName","instance","method",...M,`try {
    return instance !== null
        ? instance[method](${T})
        : getGlobalName(method)(${T});
} catch (e) {
    rethrowJsAsJava(e);
}`).bind(null,x,D);t.teavmJso["construct"+e]=new Made("rethrowJsAsJava","constructor",...M,`try {
    return new constructor(${T});
} catch (e) {
    rethrowJsAsJava(e);
}`).bind(null,x);t.teavmJso["arrayOf"+e]=new Made(...M,"return ["+T+"]");M.push("p"+(e+1))}}function e(e){return new Proxy(e,{get(e,t){const n=e[t];return new WebAssembly.Global({value:"externref",mutable:false},n)}})}async function W(e,o){const t=[];const n={};for(const{module:a,name:r}of m(e)){if(a in o){continue}let e=n[a];if(e===void 0){const s=[];e=s;n[a]=e;t.push((async()=>{const e=await import(a);const t={};for(const n of s){const r=n==="__self__"?e:e[n];t[n]=new WebAssembly.Global({value:"externref",mutable:false},r)}o[a]=t})())}e.push(r)}if(t.length===0){return}await Promise.all(t)}function m(e){const t=WebAssembly.Module.customSections(e,"teavm.imports");if(t.length!==1){return WebAssembly.Module.imports(e).filter(e=>e.kind==="global")}return JSON.parse((new TextDecoder).decode(t[0]))}async function r(e,t){if(!t){t={}}const n=t.nodejs||typeof process!=="undefined";const r=t.emscriptenModules??{};const o=t.stackDeobfuscator??{};const a=o.infoLocation??"auto";const s=C(e,n);const[l,i,c,u]=await Promise.all([o.enabled?F(e,o,n):Promise.resolve(null),s,E(e,a,o,n),z(r,n)]);const f={};const p={};const m=n?e=>process.exit(e):t.onExit;const d=k(f,p,await j(),m);const h=await A(f,t,i,u);if(typeof t.installImports!=="undefined"){t.installImports(f)}if(!t.noAutoImports){await W(i,f)}const y=await WebAssembly.instantiate(i,f);h.malloc=y.exports["teavm.malloc"];h.free=y.exports["teavm.free"];h.realloc=y.exports["teavm.realloc"];d.supplyExports(y.exports);if(l){const w=a==="auto"||a==="embedded"?i:null;const g=T(w,c,l);if(g!==null){d.supplyStackDeobfuscator(g)}}const b={exports:p,instance:y,module:i,get killedWithCode(){return d.killedWithCode}};for(const v in y.exports){const x=y.exports[v];if(x instanceof WebAssembly.Global){Object.defineProperty(p,v,{get:()=>x.value})}}return b}async function C(e,t){if(typeof e!=="string"){return await WebAssembly.compile(e,{builtins:["js-string"]})}const[n,r]=await d(e,t);const o=await WebAssembly.compileStreaming(n,{builtins:["js-string"]});r();return o}var o=null;function j(){if(o===null){o=(async()=>{const e=new Int8Array([0,97,115,109,1,0,0,0,1,7,1,96,1,127,1,100,111,2,31,1,14,119,97,115,109,58,106,115,45,115,116,114,105,110,103,12,102,114,111,109,67,104,97,114,67,111,100,101,0,0,3,1,0,5,4,1,1,0,0,7,10,1,6,109,101,109,111,114,121,2,0,10,-127,-128,-128,0,0]);try{const t=new Response(e,{headers:{"Content-Type":"application/wasm"}});const n=await WebAssembly.compileStreaming(t,{builtins:["js-string"]});await WebAssembly.instantiate(n,{});return true}catch(e){return false}})()}return o}async function F(e,t,n){if(typeof e!=="string"&&!t.path){return null}try{const r={};const o=await C(t.path??`${e}-deobfuscator.wasm`,n);const a=k(r,{},await j());await A(r,{},o,[]);const s=await WebAssembly.instantiate(o,r);a.supplyExports(s.exports);return s}catch(e){console.warn("Could not load deobfuscator",e);return null}}async function d(e,t){if(!t){const n=await fetch(e);return[n,()=>{}]}else{const r=await y();const o=await r.open(e,"r");const a=await o.readableWebStream();const n=new Response(a,{headers:{"Content-Type":"application/wasm"}});return[n,()=>o.close()]}}var h;async function y(){if(!h){h=import("node:fs/promises")}return await h}function T(e,t,n){let r=null;let o=false;function a(){if(!o){o=true;if(t!==null){try{r=n.exports["createFromExternalFile"].value(t)}catch(e){console.warn("Could not load create deobfuscator",e)}}if(r==null&&e!==null){try{r=n.exports["createForModule"].value(e)}catch(e){console.warn("Could not create deobfuscator from module data",e)}}}}return e=>{a();return r!==null?r.deobfuscate(e):[]}}async function E(e,t,n,r){if(!n.enabled){return null}if(typeof e!=="string"&&!n.externalInfoPath){return null}if(t!=="auto"&&t!=="external"){return null}if(typeof n.externalInfoPath==="object"&&n.externalInfoPath instanceof Int8Array){return n.externalInfoPath}const o=n.externalInfoPath??e+".teadbg";let a;if(!r){const s=await fetch(o);if(!s.ok){return null}a=await s.arrayBuffer()}else{const l=await y();a=(await l.readFile(o)).buffer}return new Int8Array(a)}async function z(e,i){const t=Object.entries(e);return Promise.all(t.map(async([e,{pathToJs:t,pathToWasm:n}])=>{const[r,o]=await d(n,i);const[a,s]=await Promise.all([import(t),WebAssembly.compileStreaming(r)]);const l={name:e,jsLoader:a.default,wasmModule:s};o();return l}))}export{t as ExitError,k as defaults,r as load,e as wrapImport};
