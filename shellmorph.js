/*
Copyright (C) 2025–2026 Ido Filin. 

This JavaScript code is free software; you can redistribute it
and/or modify it under the terms of the GNU General Public
License as published by the Free Software Foundation; either
version 3 of the License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  
See the GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/

import { Context, GLNAME, Shader, Program } from "./kangas.js/context.js"
import { Texture } from "./kangas.js/texture.js"
import * as Transform from "./kangas.js/transforms.js"
import { Renderer } from "./kangas.js/renderer.js"
import { batchLoad, ProgressDisplay } from "./kangas.js/load.js"

const canvas = document.getElementById('app-canvas');
const context = new Context(canvas, {alpha:true}, [Shader, Program, Texture, Renderer]);
const canvas2d = document.createElement("canvas");
const gl = context[GLNAME];
const floatRenderExtension = gl.getExtension("EXT_color_buffer_float");

const eps = 1.0e-6;
const twopi = Transform.twopi;
const halfpi = Transform.halfpi;
const rad2deg = Transform.rad2deg;
const sizeof = Transform.sizeof;
const sin60 = Math.sqrt(3)/2;

const renderer = new context.Renderer({indexBytesize: sizeof.uint32});

window.addEventListener("DOMContentLoaded", setupApp, false);

function sigmaFromValue (val) {
	const newval = Math.exp(val);
	return (newval < 0.0001999)? 0.0 : newval;
}

let createImageFlag = false;
let multispiralFlag = false;
let shellDrawFlag = true;
let centerlineFlag = true;
let gencurveFlag = true;
let planispiralFlag = false;
let helixFlag = false;
let arithmeticFlag = false;
let shellOpacity = 1.0;
function cot(x) {return 1.0/Math.tan(x)};
function acot(x) {return Math.atan(1.0/x)};
let pitchAngle,rollAngle,
	leadAngle0 = Number(document.getElementById('lead0-slider').value), 
	leadAngleFin,
	wTilde = Number(document.getElementById('w-slider').value),
	sigma = sigmaFromValue(Number(document.getElementById('sigma-slider').value)),
	dilation = Number(document.getElementById('dilation-slider').value),
	rho = Number(document.getElementById('rho-slider').value),
	spiralExpansion,
	leadAngleRate,
	centerBeta, centerAlpha;
const sigmaLabel = document.querySelector('#sigma-label');
const dilationLabel = document.querySelector('#dilation-label');
const rhoLabel = document.querySelector('#rho-label');
const dispLabel = document.querySelector('#derived-label');

async function setupApp(evt) {
	window.removeEventListener(evt.type, setupApp, false);

	let progressShow = new ProgressDisplay();
	document.body.appendChild(progressShow.htmlElement);
	let shaderPrograms = await loadShaderPrograms(progressShow);
	initRendering(shaderPrograms);
	renderer.setDefaultResizer(resizeCanvasCallback);

	/* Setup user interface */
	let button = document.getElementById('fullscreen-button');
	button.onclick = ()=>{canvas.requestFullscreen(canvas)};
	button = document.getElementById('image-render');
	button.onclick = () =>{createImageFlag = true;scene()};

	let slider = document.getElementById('pitch-slider');
	const pitchLabel = document.querySelector('#pitch-label');
	slider.oninput = function(){
		pitchAngle = Number(this.value); 
		pitchLabel.innerHTML=`Pitching angle: ${pitchAngle}&deg;`; 
		scene();};
	slider.oninput()

	slider = document.getElementById('roll-slider');
	const rollLabel = document.querySelector('#roll-label');
	slider.oninput = function(){
		rollAngle = Number(this.value); 
		rollLabel.innerHTML=`Rolling angle: ${rollAngle}&deg;`; 
		scene();};
	slider.oninput()

	slider = document.getElementById('lead0-slider');
	const leadLabel = document.querySelector('#lead0-label');
	slider.oninput = function(){
		leadAngle0 = Number(this.value); 
		recalcDerivedCoilingParams();
		leadLabel.innerHTML=`&#x1D706&#x2080;: ${leadAngle0}, ${(leadAngle0*rad2deg).toPrecision(3)}&deg;`; 
		scene();};
	slider.oninput()

	slider = document.getElementById('w-slider');
	const wslideLabel = document.querySelector('#w-label');
	slider.oninput = function(){
		wTilde = Number(this.value); 
		recalcDerivedCoilingParams();
		wslideLabel.innerHTML=`w&#x0303;: ${wTilde}, &#x1D6FE;=${spiralExpansion.toPrecision(3)}`; 
		scene();};
	slider.oninput()

	slider = document.getElementById('sigma-slider');
	slider.oninput = function(){
		sigma = sigmaFromValue(Number(this.value)); 
		recalcDerivedCoilingParams();
		scene();};
	slider.oninput()

	slider = document.getElementById('dilation-slider');
	slider.oninput = function(){
		dilation = Number(this.value); 
		recalcDerivedCoilingParams();
		scene();};
	slider.oninput()

	slider = document.getElementById('rho-slider');
	slider.oninput = function(){
		rho = Number(this.value); 
		recalcDerivedCoilingParams();
		scene();};
	slider.oninput()

	let checkboxElmnt = document.querySelector("#multispiral-check"); 
	multispiralFlag=checkboxElmnt.checked;
	checkboxElmnt.onclick = function(){
		multispiralFlag=this.checked;
		scene();
	};
	const multiSpiralCheck = checkboxElmnt;

	checkboxElmnt = document.querySelector("#shelldraw-check");
	shellDrawFlag=checkboxElmnt.checked;
	checkboxElmnt.onclick = function(){
		shellDrawFlag=this.checked;
		scene();
	};
	const shellDrawCheck = checkboxElmnt;

	checkboxElmnt = document.querySelector("#centerline-check");
	centerlineFlag=checkboxElmnt.checked;
	checkboxElmnt.onclick = function(){
		centerlineFlag=this.checked;
		scene();
	};
	const centerlineCheck = checkboxElmnt;

	checkboxElmnt = document.querySelector("#gencurve-check");
	gencurveFlag=checkboxElmnt.checked;
	checkboxElmnt.onclick = function(){
		gencurveFlag=this.checked;
		scene();
	};
	const genCurveCheck = checkboxElmnt;

	checkboxElmnt = document.querySelector("#planispiral-check");
	planispiralFlag=checkboxElmnt.checked;
	checkboxElmnt.onclick = function(){
		planispiralFlag=this.checked;
		scene();
	};
	const planispiralCheck = checkboxElmnt;

	checkboxElmnt = document.querySelector("#helix-check");
	helixFlag=checkboxElmnt.checked;
	checkboxElmnt.onclick = function(){
		helixFlag=this.checked;
		scene();
	};
	const helixCheck = checkboxElmnt;

	checkboxElmnt = document.querySelector("#arithshell-check");
	arithmeticFlag=checkboxElmnt.checked;
	checkboxElmnt.onclick = function(){
		arithmeticFlag=this.checked;
		scene();
	};

	slider = document.getElementById('opacity-slider');
	const opacLabel = document.querySelector('#opacity-label');
	slider.oninput = function(){
		shellOpacity = Number(this.value); 
		opacLabel.innerHTML=`Shell opacity: ${shellOpacity}`; 
		scene();};
	slider.oninput()
}

async function loadShaderPrograms(progress) {
	const urls = new Map([
		["gencurve.vsh", "shellgeometry" ], 
		["shelleffects.fsh", "shelleffects"],
	]);
	let shaderTexts = await batchLoad( urls, progress, "Loading shaders" );
	let shellprog = new context.Program(shaderTexts.shellgeometry, shaderTexts.shelleffects);
	return { shell: shellprog } ;
}

const fbosize = 1024;
let shaders;
let cleanupIsSet = false;
const thetaN = 1512;
const phiN = 256;
function initRendering (progs) {
	shaders = progs;
	const shellVData = shellVertices(thetaN, phiN, maxTheta0);
	renderer.addVertexData("shellcoords", {
		data: shellVData.coords,
		attributes : [{coord:2}],
		bytesize : sizeof.float32,
	});
	renderer.addVertexData("shellindices", {
		buffertype:"index",
		data: shellVData.indices,
		bytesize: sizeof.uint32,
	});
	renderer.updateBuffers();
	
	gl.frontFace(gl.CCW);
	gl.enable(gl.CULL_FACE);
	gl.depthFunc(gl.LEQUAL);
	gl.enable(gl.DEPTH_TEST);
	gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
	gl.enable(gl.BLEND);
	gl.clearColor(0.0, 0.0, 0.0, 0.0);
	gl.clearDepth(1.0);
	gl.flush();

	resizeCanvasCallback();
	//console.log(gl.drawingBufferWidth);
	scene();

	if (!cleanupIsSet) {
		//console.log("Setup cleanup");
		context.cleanup.push(
			renderer, 
			shaders,	
		);
		cleanupIsSet = true;
	}
}

const centerS0 = 0.005;
const centerSfin = 1.157035;
const maxTheta0 =  5.25*twopi;
const centerW0 = maxTheta0/Math.log(centerSfin/centerS0);
const shellWindingOffset = -0.5*Math.PI;
let centerlineDilation = 0.005625;
let zRescale=1.0, zOffset=0.0;
let projectionMatrix;
function shellScene(timestamp) {
	const offsets = renderer.vertexData;
	const prog = shaders.shell;
	const rotMat = Transform.matProd( 
		Transform.translationYawPitchRoll( 
			[0.0, 0.0, 0.0], 
			[pitchAngle*Math.PI/180, 0, 0]),
		Transform.translationYawPitchRoll( 
			[0.0, 0.0, 0.0], 
			[Math.PI, 0 , -rollAngle*Math.PI/180] ));

	let fbo=null;
	if (createImageFlag) 
		fbo = null;
	gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
	if (fbo===null)
		gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
	else
		gl.viewport (0.0, 0.0, fbo.width, fbo.height);
	gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);

	gl.useProgram(prog[GLNAME]);
	gl.uniformMatrix4fv(prog.rotmatrix, false, rotMat);
	gl.uniform2f(prog.lambda, leadAngle0, leadAngleRate);
	gl.uniform1f(prog.expansionRate, spiralExpansion);
	gl.uniform1f(prog.zOffset, zOffset);
	bindAttributePointer(prog.coord, offsets.shellcoords, offsets.shellcoords.coord);
		
	const illustratioinColorFactor=0.3;
	gl.uniform1f(prog.fixedcolorFactor, illustratioinColorFactor);
	gl.uniform1f(prog.windingOffset, 0.0*Math.PI);
	/* Draw centerline */
	if (centerlineFlag) {
		gl.uniform1f(prog.S0, centerS0);
		gl.uniform1f(prog.beta, centerBeta);
		gl.uniform3f(prog.fixedColor, 1.0, 0.0, 0.0 );
		gl.uniform2f(prog.dilation, centerlineDilation, 1.0);
		gl.uniform1f(prog.windingOffset, 0.0*Math.PI);
		gl.uniform1f(prog.alphaOut, 1.0);
		gl.disable(gl.CULL_FACE);
		gl.drawElements(gl.TRIANGLE_STRIP, offsets.shellindices.data.length, gl.UNSIGNED_INT, offsets.shellindices.byteoffset);
		gl.enable(gl.CULL_FACE);
	}

	/* Draw planispirals */
	if (planispiralFlag) {
		gl.uniform1f(prog.alphaOut, 0.85);
		gl.uniform1f(prog.S0, centerS0);
		gl.uniform1f(prog.beta, Math.PI/2.0);
		gl.uniform2f(prog.lambda, 0.0, 0.0);
		gl.uniform3f(prog.fixedColor, 0.0, 0.0, 1.0 );
		gl.uniform2f(prog.dilation, centerlineDilation/1.5, 1.0);
		gl.uniform1f(prog.zOffset, 0.5*projectionMatrix[15]);
		gl.drawElements(gl.TRIANGLE_STRIP, offsets.shellindices.data.length, gl.UNSIGNED_INT, offsets.shellindices.byteoffset);
		gl.uniform1f(prog.expansionRate, spiralExpansion);
		gl.uniform2f(prog.lambda, leadAngle0, leadAngleRate);
		gl.uniform1f(prog.beta, centerBeta);
		gl.uniform1f(prog.zOffset, zOffset);
	}

	/* Draw a regular circular helix */
	if (helixFlag) {
		gl.uniform1i(prog.circhelix, true);
		gl.uniform1f(prog.alphaOut, 0.85);
		gl.uniform1f(prog.beta, centerBeta);
		gl.uniform3f(prog.fixedColor, 0.0, 0.0, 1.0 );
		gl.uniform2f(prog.dilation, centerlineDilation*3, 1.0);
		gl.drawElements(gl.TRIANGLE_STRIP, offsets.shellindices.data.length, gl.UNSIGNED_INT, offsets.shellindices.byteoffset);
		gl.uniform1i(prog.circhelix, false);
	}

	/* Draw shell */
	gl.uniform1f(prog.S0, centerS0);
	gl.uniform1f(prog.windingOffset, shellWindingOffset);
	gl.uniform1f(prog.beta, centerBeta);
	gl.uniform3f(prog.fixedColor, 1.0, 1.0, 1.0 );
	gl.uniform1f(prog.fixedcolorFactor, 0.7);
	gl.uniform2f(prog.dilation, dilation, rho);
	gl.uniform1f(prog.alphaOut, shellOpacity);
	if (multispiralFlag) {
		gl.uniform1i(prog.multispiral, true);
		gl.disable(gl.CULL_FACE);
		gl.drawElements(gl.TRIANGLE_STRIP,
			offsets.shellindices.data.length,
			gl.UNSIGNED_INT,
			offsets.shellindices.byteoffset); 
		gl.uniform1i(prog.multispiral, false);
		gl.enable(gl.CULL_FACE);
	}
	if (shellDrawFlag) {
		gl.enable(gl.CULL_FACE);
		gl.depthFunc(gl.LESS);
		gl.drawElements(gl.TRIANGLE_STRIP,
			offsets.shellindices.data.length,
			gl.UNSIGNED_INT,
			offsets.shellindices.byteoffset); 
		gl.disable(gl.CULL_FACE);
		gl.drawElements(gl.TRIANGLE_STRIP,
			offsets.shellindices.data.length,
			gl.UNSIGNED_INT,
			offsets.shellindices.byteoffset); 
		gl.depthFunc(gl.LEQUAL);
		gl.enable(gl.CULL_FACE);
	}
	gl.uniform1i(prog.multispiral, false);

	/* Draw generating curve(s) */
	if (gencurveFlag) {
		gl.disable(gl.CULL_FACE);
		gl.uniform3f(prog.fixedColor, 1.0, 0.0, 0.0 );
		gl.uniform1f(prog.fixedcolorFactor, 0.5);
		gl.uniform2f(prog.dilation, dilation, rho);
		gl.uniform1f(prog.alphaOut, 0.9);
		for (let i of Array(30).fill().map((e,i)=>Math.round(2 + Math.E*Math.PI*i + 0.2*i**2))) {
			gl.drawElements(gl.TRIANGLE_STRIP, 
				(phiN+1)*2, 
				gl.UNSIGNED_INT, 
				(phiN+1)*(thetaN - i)*2*sizeof.uint32 + 
					offsets.shellindices.byteoffset
			);
		}
		gl.uniform1f(prog.windingOffset, 0.0*Math.PI);
		gl.drawElements(gl.TRIANGLE_STRIP, 
			(phiN+1)*2, 
			gl.UNSIGNED_INT, 
			(phiN+1)*(thetaN - 2 )*2*sizeof.uint32 + offsets.shellindices.byteoffset
		);
	}

	if (createImageFlag) {
		imageFromFBO(fbo);
		createImageFlag = false;
	}

}

function bindAttributePointer(attribHandle, buffer, bufferHandle) {
gl.vertexAttribPointer(attribHandle, 
	bufferHandle.size, gl.FLOAT, false, 
	buffer.bytestride, 
	bufferHandle.byteoffset);
}

function shellVertices(numTheta=72, numAperture=24, maxTheta=twopi*3) {
	const numAp = numAperture + 1;
	const numCoords=numAp*numTheta*2;
	const shellCoords = Array.from({length: numCoords}, (v,i)=>{
		const denom = 2*numAp,
			j = Math.trunc(i/denom),
			k = Math.floor(i/2)%numAp,
			theta = j*maxTheta/(numTheta - 1),
			phi = -Math.PI + k*twopi/numAperture + ((k==0) && eps|| 0.0);
			return (i%2 == 0)? theta : phi ;
		}); 
	const numIndices = numAp*(numTheta-1)*2;
	const shellIndices = Array.from({length: numIndices}, (v,i)=>{
		const denom = 2*numAp,
			j = 1 + Math.trunc(i/denom),
			k = Math.floor(i/2)%numAp;
			return (i%2 == 0)? j*numAp+k : (j-1)*numAp+k ;
		}); 
	return { coords: Float32Array.from(shellCoords), indices: Uint32Array.from(shellIndices) };
}

function resizeCanvasCallback (e) {
	if (document.fullscreenElement===null) {
		canvas.width=fbosize;
		canvas.height=fbosize;
	}
	gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
	projectionMatrix = calcProjection(context.aspect);
	gl.useProgram(shaders.shell[GLNAME]);
	gl.uniformMatrix4fv(shaders.shell.projmatrix, false, projectionMatrix);
	scene();
}

function calcProjection (ratio=1.0) {
	let P = Transform.identity();
	P[0] = (ratio < 1.0) ? ratio : 1.0;
	P[5] = (ratio < 1.0) ? 1.0 : 1.0/ratio;
	P[15] = zRescale;
	return P;
}

function imageFromFBO (fbo) {
	let finalimg = new Image();
	finalimg.src = canvas.toDataURL("image/png", 1.0);
	let finalimgAnchor = document.createElement("a");
	finalimgAnchor.setAttribute("href", finalimg.src);
	let finalimgName = 
		"spiramirabilis-"
		+ ((new Date()).toLocaleDateString() + " " 
			+ (new Date()).toLocaleTimeString())
		.replace(/\W+/g,"-")
		+ ".png";
	finalimgAnchor.setAttribute("download", finalimgName);
	finalimgAnchor.appendChild(finalimg);
	let imgContainer = document.querySelector("#final-image-container");
	imgContainer.innerHTML="";
	imgContainer.style.display = "flex";
	imgContainer.appendChild(finalimgAnchor);
}

function clamp(x,xmin,xmax) {return Math.min(Math.max(xmin,x),xmax)};
function recalcDerivedCoilingParams() {	
	let zMin,zMax,rMax,zRange
	const maxTheta =  maxTheta0*wTilde/centerW0,
		g = spiralExpansion = 1.0/wTilde,
		c = leadAngleRate = sigma/Math.sqrt(1+sigma**2),
		cCompl = 1.0/Math.sqrt(1+sigma**2),
		psi = Math.atan(g),
		denom = g**2+c**2,
		s = centerS0*Math.exp(g*maxTheta);

	function zOfTheta(theta) {
		return centerS0 * Math.exp(g*theta) *
			( g**2/denom*Math.sin(leadAngle0+c*theta) - 
				c*g/denom*Math.cos(leadAngle0+c*theta) );
	}

	const leadAngleFin = leadAngle0 + leadAngleRate*maxTheta,
		translation0 = cCompl*Math.sin(leadAngle0),
		translationFin = cCompl*Math.sin(leadAngleFin);
	let z0 =  zOfTheta(0),
		zFin = zOfTheta(maxTheta);
	let apsize0 = centerS0*dilation, 
		shellWindingFactor = Math.exp(g*shellWindingOffset),
		apsize = s*dilation*shellWindingFactor;

	const sinRoot1 = Math.floor(leadAngleFin/Math.PI)*Math.PI,
		sinRoot2 = sinRoot1 - Math.PI,
		windingRoot1 = (sinRoot1-leadAngle0)/c,
		windingRoot2 = (sinRoot2-leadAngle0)/c,
		zRoot1 = zOfTheta(windingRoot1),
		zRoot2 = zOfTheta(windingRoot2);
	
	const seqMin = (ary) => ary.reduce((x,a)=>Math.min(x,a), +Infinity), 
		seqMax = (ary) => ary.reduce((x,a)=>Math.max(x,a), -Infinity);
	zMin = (windingRoot2>0)?  Math.min(zRoot1,zRoot2) :
				(windingRoot1>0)? seqMin([z0,zFin,zRoot1]) : 
					Math.min(z0,zFin);
	zMax = (windingRoot2>0)?  Math.max(zRoot1,zRoot2) :
				(windingRoot1>0)? seqMax([z0,zFin,zRoot1]) : 
					Math.max(z0,zFin);

	let rRange = s*(1-Math.exp(-g*Math.PI)) * 2.0/Math.PI + 1.0*apsize;
	//console.log(`${zMin} ${zMax}`);
	zRange =  (zMax - zMin) + 1.0*apsize;
	zRange = (zRange > rRange)? zRange : rRange;
	zRescale = zRange * 0.6;
	zOffset = (zMin+zMax)/2.0;

	resizeCanvasCallback();
	let centerBeta = Math.atan(spiralExpansion / 
			Math.sqrt(1+spiralExpansion**2) *
			cot(leadAngle0));
	centerAlpha = acot(spiralExpansion/Math.sin(centerBeta));
	dispLabel.innerHTML=`&#x1D6FD;&#x2080;=${(centerBeta*rad2deg).toPrecision(3)}&deg;, &#x1D6FC;&#x2080;=${(centerAlpha*rad2deg).toPrecision(3)}&deg;`; 
	sigmaLabel.innerHTML=`&#x1D70E;: ${sigma.toPrecision(2)}, &#x1D706;<sub>final</sub>=${(leadAngleFin*rad2deg).toPrecision(4)}&deg;`; 
	dilationLabel.innerHTML=`Aperture dilation, q: ${dilation.toPrecision(2)}`; 
	rhoLabel.innerHTML=`Aperture ratio, &#x1D70C;=b\/a: ${rho.toPrecision(2)}`; 

	centerlineDilation = dilation*shellWindingFactor/10.0; 
}

function scene() {
	const prog = shaders.shell;
	gl.uniform1i(prog.arithmetic, arithmeticFlag);
	gl.uniform1i(prog.circhelix, false);
	gl.uniform1i(prog.multispiral, false);
	gl.uniform3f(prog.thetaFactor, wTilde/centerW0, maxTheta0, wTilde/centerW0*maxTheta0 );
	renderer.animate(shellScene);
}
