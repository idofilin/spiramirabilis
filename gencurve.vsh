/*
Copyright (C) 2025–2026 Ido Filin. 

This GLSL code is free software; you can redistribute it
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

precision highp float;
#define PI 3.141592653589793238462643383279502884

in vec2 coord;

smooth centroid out vec3 positVec;
smooth centroid out vec3 surfaceNormal;
smooth centroid out vec2 thetaphi;

uniform vec2 lambda;
uniform vec3 thetaFactor;
uniform float expansionRate;
uniform float beta;
uniform float S0;
uniform vec2 dilation;
uniform float windingOffset;
uniform float zOffset;
uniform mat4 projmatrix;
uniform mat4 rotmatrix;
uniform int circhelix;
uniform int arithmetic;

float solutionXcoord(float theta, float c, float gamma, float lambda) {
/* This is taken from symbolic math solution, using GNU Octave and SymPy */
    return -pow(c, 4.0)*cos(lambda)*cos(theta) + pow(c, 3.0)*gamma*sin(lambda)*cos(theta) - 2.0*pow(c, 3.0)*sin(lambda)*sin(theta) - pow(c, 2.0)*pow(gamma, 2.0)*cos(lambda)*cos(theta) - 3.0*pow(c, 2.0)*gamma*sin(theta)*cos(lambda) + c*pow(gamma, 3.0)*sin(lambda)*cos(theta) + 3.0*c*gamma*sin(lambda)*cos(theta) + 2.0*c*sin(lambda)*sin(theta) - pow(gamma, 3.0)*sin(theta)*cos(lambda) + pow(gamma, 2.0)*cos(lambda)*cos(theta) - gamma*sin(theta)*cos(lambda) + cos(lambda)*cos(theta);
}

float solutionYcoord(float theta, float c, float gamma, float lambda) {
/* This is taken from symbolic math solution, using GNU Octave and SymPy */
    return -pow(c, 4.0)*sin(theta)*cos(lambda) + pow(c, 3.0)*gamma*sin(lambda)*sin(theta) + 2.0*pow(c, 3.0)*sin(lambda)*cos(theta) - pow(c, 2.0)*pow(gamma, 2.0)*sin(theta)*cos(lambda) + 3.0*pow(c, 2.0)*gamma*cos(lambda)*cos(theta) + c*pow(gamma, 3.0)*sin(lambda)*sin(theta) + 3.0*c*gamma*sin(lambda)*sin(theta) - 2.0*c*sin(lambda)*cos(theta) + pow(gamma, 3.0)*cos(lambda)*cos(theta) + pow(gamma, 2.0)*sin(theta)*cos(lambda) + gamma*cos(lambda)*cos(theta) + sin(theta)*cos(lambda);
}

float arithArclength(float u) {
	float uFactor = sqrt(1.0+u*u); 
	return u*uFactor + log(u + uFactor);
}

void main()
{
	float g = expansionRate;
	float lead0 = lambda.x;
	float c = lambda.y;
	float theta = coord.x*thetaFactor.x + windingOffset;
	float maxTheta = thetaFactor.z;	
	float phi = coord.y;
	float q = dilation.x;
	float rho = dilation.y;

	float s = S0*exp(g*theta);
	float lead = lead0 + c*theta;
	vec2 revVec = vec2(cos(theta), sin(theta));
	float xydenom = pow(c,4.0) + 
			2.0*pow(c,2.0)*pow(g,2.0) - 
			2.0*pow(c,2.0) + 
			pow(g,4.0) + 
			2.0*pow(g,2.0) + 1.0;
	float xcoordFactor = solutionXcoord(theta, c, g, lead);
	float ycoordFactor = solutionYcoord(theta, c, g, lead);
	float cCompl = sqrt(1.0-c*c);
	float c2g2 = pow(c,2.0) + pow(g,2.0);
	vec3 spiral = g*s * 
			vec3(xcoordFactor/xydenom, ycoordFactor/xydenom,
				cCompl*(c*cos(lead) - g*sin(lead))/c2g2
				) + 
			vec3(0.0, 0.0, zOffset);

	vec3 tVec = vec3( 
		-cos(lead)*sin(theta) + c*sin(lead)*cos(theta),
		+cos(lead)*cos(theta) + c*sin(lead)*sin(theta),
		-cCompl*sin(lead)	
		);
	vec3 nVec = vec3(-cCompl*revVec, -c);

	if ( bool(circhelix) || bool(arithmetic) ) {
		float tanLeadAng = tan(lead0);
		float scale = projmatrix[3][3];
		float leadScaler = sqrt(1.0+tanLeadAng*tanLeadAng);
		float arithScaler = 1.0/sqrt(1.0+theta*theta);
		if (bool(circhelix)) { 
			float helixR = 0.25*scale;
			s = scale;
			spiral = vec3( helixR*revVec, -tanLeadAng*helixR*theta ) + 
						vec3(0.0, 0.0,
								tanLeadAng*helixR*maxTheta/2.0);
		} else {
			float maxS = S0*exp(g*maxTheta)*(1.0+q);
			float maxArithS = leadScaler/2.0 * arithArclength(maxTheta);
			float rate = maxS / maxArithS;
			spiral = vec3( rate*theta*revVec, 
							-tanLeadAng*rate/2.0*arithArclength(theta) ) 
						+ vec3(0.0, 0.0,
								tanLeadAng*rate/4.0*arithArclength(thetaFactor.z));
			s = rate/2.0 * leadScaler* arithArclength(theta);
			s = maxS*theta/maxTheta; 
		}
		tVec = vec3( arithScaler*vec2(revVec.x - theta*revVec.y, 
					revVec.y + theta*revVec.x),
				-tanLeadAng)/leadScaler; 
		nVec = vec3( -revVec.y - theta*revVec.x, 
				revVec.x - theta*revVec.y,
				0.0) * arithScaler;
	}

	vec3 binVec = normalize(cross(tVec,nVec));
	float cphi = cos(phi) ;
	float sphi = sin(phi);
	vec3 apertureMargin = nVec*cphi + binVec*sphi;	

	float ellipseR = rho/sqrt(rho*rho*cphi*cphi + sphi*sphi);
	vec3 gencurvepoint = q*s*ellipseR*apertureMargin;
    positVec = spiral + gencurvepoint;
	gl_Position =  projmatrix * rotmatrix * vec4(positVec, 1.0);
	vec3 marginNormal = normalize(rho*nVec*cphi + binVec*sphi);	
	surfaceNormal = (rotmatrix * vec4( marginNormal, 1.0) ).xyz ;     
	thetaphi = vec2(theta, phi);
}

