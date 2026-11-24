import { useCallback, useEffect, useState } from 'react';
import { getUnreadMessageCount } from '@/lib/socialApi';

export function useUnreadMessageCount() {
  const [count,setCount]=useState(0);
  const refresh=useCallback(()=>{
    void getUnreadMessageCount()
      .then(result=>setCount(Math.max(0,result.count)))
      .catch(()=>setCount(0));
  },[]);
  useEffect(()=>{
    refresh();
    const timer=window.setInterval(refresh,30_000);
    window.addEventListener('nexora:messages-updated',refresh);
    return ()=>{
      window.clearInterval(timer);
      window.removeEventListener('nexora:messages-updated',refresh);
    };
  },[refresh]);
  return count;
}
