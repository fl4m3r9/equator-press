import math
a=6378137.0;f=1/298.257223563;oLat=1.366666;oLon=103.833333;oN=38744.572;oE=28001.642;k=1.0
b=a*(1-f);e2=(2*f)-(f*f);e4=e2*e2;e6=e4*e2
A0=1-(e2/4)-(e4*3/64)-(e6*5/256);A2=(3/8)*(e2+(e4/4)+(e6*15/128));A4=(15/256)*(e4+(e6*3/4));A6=35*e6/3072
def calcM(lat):
    r=math.radians(lat);return a*((A0*r)-(A2*math.sin(2*r))+(A4*math.sin(4*r))-(A6*math.sin(6*r)))
def to_latlon(N,E):
    Nprime=N-oN;Mo=calcM(oLat);Mprime=Mo+(Nprime/k);n=(a-b)/(a+b);n2=n*n;n3=n2*n;n4=n2*n2
    G=a*(1-n)*(1-n2)*(1+(9*n2/4)+(225*n4/64))*(math.pi/180)
    sigma=(Mprime*math.pi)/(180*G)
    latPrime=sigma+((3*n/2)-(27*n3/32))*math.sin(2*sigma)+((21*n2/16)-(55*n4/32))*math.sin(4*sigma)+(151*n3/96)*math.sin(6*sigma)+(1097*n4/512)*math.sin(8*sigma)
    s=math.sin(latPrime);rhoPrime=a*(1-e2)/((1-e2*s*s)**1.5);vPrime=a/math.sqrt(1-e2*s*s)
    psiPrime=vPrime/rhoPrime;t=math.tan(latPrime);Eprime=E-oE;x=Eprime/(k*vPrime)
    lat=latPrime-(t/(k*rhoPrime))*(Eprime*x/2)+(t/(k*rhoPrime))*(Eprime*x**3/24)*(-4*psiPrime**2+9*psiPrime*(1-t*t)+12*t*t)
    secLat=1/math.cos(latPrime)
    lon=math.radians(oLon)+secLat*x-secLat*(x**3/6)*(psiPrime+2*t*t)+secLat*(x**5/120)*(-4*psiPrime**3*(1-6*t*t)+psiPrime**2*(9-68*t*t)+72*psiPrime*t*t+24*t**4)
    return math.degrees(lat),math.degrees(lon)
