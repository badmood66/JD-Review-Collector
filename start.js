chrome.action.onClicked.addListener(async tab=>{
 try{
 const url=new URL(tab.url);
 if(url.origin!=='https://item.jd.com'||!/^\/\d+\.html$/.test(url.pathname))throw Error('请在京东商品详情页启动');
 await chrome.scripting.executeScript({target:{tabId:tab.id},files:['panel.js']});
 await chrome.action.setBadgeText({tabId:tab.id,text:''});
 }catch(e){
 await chrome.action.setBadgeText({tabId:tab.id,text:'!'});
 await chrome.action.setTitle({tabId:tab.id,title:e.message});
 }
});
