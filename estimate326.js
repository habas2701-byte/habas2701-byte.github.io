/* Offline candidates. No observation outside the fitting partition enters
   a proposed center. The review partition has only the power to reject. */
const Estimate326=(()=>{
  "use strict";
  const methods=["central","median","joint","conservative","local"];
  // Uniform observations with unknown endpoints and log-uniform scale.
  // Integrate over unobserved support beyond each extreme. Use the same
  // central prior as Boundary43, with a flatter alternative as a control.
  function density(t,n,trim){
    const outside=u=>u<trim?1-(1-trim)*((1-trim)/(1-u))**n:trim*(trim/u)**n;
    return Math.max(0,1-outside(t)-outside(1-t));
  }
  function locate(g,train,method,prior){
    if(g.field==null||method==="central")return prior;
    const values=train.rows.map(r=>+r[g.field]),n=values.length;
    const low=Math.min(...values),range=Math.max(...values)-low;
    if(!range||!Number.isFinite(range))return prior;
    const a=(g.lo-low)/range,b=(g.hi-low)/range,mid=(b+a)/2;
    if(!(a<b))return prior;
    const trim=.10;
    if(a>.24&&b<.76&&n>=30)return (g.lo+g.hi)/2;
    // The joint loss values an entire run without mistakes. Its exponential
    // kernel is the probability of zero observations between an estimated
    // and a possible cutoff under a Poisson approximation. Estimate the
    // local intensity from the observed sample, excluding exceptions.
    const active=g.lowCount+g.highCount;
    const rate=method==="median"?0:method==="local"?active*2:active;
    const count=96,dx=(b-a)/count,fall=Math.exp(-rate*dx);
    const data=new Float64Array(count);
    let sum=0;
    for(let i=0;i<count;i++){
      const v=a+(i+.5)*dx;
      data[i]=density(v,n,trim);
      if(method==="conservative")data[i]=.75*data[i]+.25;
      sum+=data[i];
    }
    if(!sum)return low+range*mid;
    const right=new Float64Array(count+1);
    for(let j=count-1;j>=0;j--)right[j]=data[j]+fall*right[j+1];
    let left=0,prev=-right[0];
    for(let j=1;j<=count;j++){
      left=data[j-1]+fall*left;
      const diff=left-right[j];
      if(diff>=0){
        const t=a+dx*(j-1-prev/(diff-prev));
        return Math.max(g.lo,Math.min(g.hi,low+range*t));
      }
      prev=diff;
    }
    return prior;
  }
  function propose(B,train,method){
    if(!methods.includes(method))throw Error("Unknown estimator.");
    const fit=B.fit(train,"central");
    if(!fit.ok||method==="central")return fit;
    return {...fit,method,centers:fit.model.pool.map((g,i)=>locate(g,train,method,fit.centers[i]))};
  }
  return {methods,propose};
})();
if(typeof module!=="undefined")module.exports=Estimate326;
