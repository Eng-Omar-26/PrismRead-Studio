package com.omarkassim.prismread;
import android.app.Activity;
import android.database.Cursor;
import android.net.Uri;
import android.os.Bundle;
import android.provider.DocumentsContract;
import android.webkit.*;
import android.widget.Toast;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

// Interactive HTML runs in a separate WebView without the application bridge.
public class HtmlActivity extends Activity {
  private WebView web;
  private Uri tree;
  private static final String HOST="document.local";
  public void onCreate(Bundle state){
    super.onCreate(state);
    web=new WebView(this);setContentView(web);
    web.getSettings().setJavaScriptEnabled(true);
    web.getSettings().setSupportZoom(true);
    web.getSettings().setBuiltInZoomControls(true);
    web.getSettings().setDisplayZoomControls(false);
    web.getSettings().setUseWideViewPort(true);
    web.getSettings().setLoadWithOverviewMode(true);
    web.getSettings().setDomStorageEnabled(false);
    web.getSettings().setAllowFileAccess(false);
    web.getSettings().setAllowContentAccess(false);
    web.getSettings().setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    String folder=getIntent().getStringExtra("tree");
    if(folder!=null)tree=Uri.parse(folder);
    web.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
        Uri u=r.getUrl();return !"https".equals(u.getScheme())||!HOST.equals(u.getHost());
      }
      @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
        Uri u=r.getUrl();
        if(tree!=null&&"https".equals(u.getScheme())&&HOST.equals(u.getHost())){
          try{
            Uri file=resolve(u.getPathSegments());
            if(file!=null){
              String mime=getContentResolver().getType(file);
              if(mime==null||mime.equals("application/octet-stream")){
                String ext=MimeTypeMap.getFileExtensionFromUrl(u.toString());
                mime=MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext.toLowerCase(Locale.ROOT));
              }
              if(mime==null)mime="application/octet-stream";
              InputStream in=getContentResolver().openInputStream(file);
              if(in!=null)return new WebResourceResponse(mime,mime.startsWith("text/")||mime.contains("javascript")?"UTF-8":null,in);
            }
          }catch(Exception ignored){}
        }
        return new WebResourceResponse("text/plain","UTF-8",403,"Blocked",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
      }
    });
    try{
      if(tree!=null){
        String page=firstHtml();
        if(page==null)throw new IOException("No HTML file in this folder");
        web.loadUrl(new Uri.Builder().scheme("https").authority(HOST).appendPath(page).build().toString());
      }else{
        try(InputStream in=getContentResolver().openInputStream(Uri.parse(getIntent().getStringExtra("uri")))){
          ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] b=new byte[8192];int n;
          while((n=in.read(b))!=-1){out.write(b,0,n);if(out.size()>32*1024*1024)throw new IOException("HTML too large");}
          web.loadDataWithBaseURL("https://document.local/",new String(out.toByteArray(),StandardCharsets.UTF_8),"text/html","UTF-8",null);
        }
      }
    }catch(Exception e){Toast.makeText(this,e.getMessage(),Toast.LENGTH_LONG).show();finish();}
  }
  private static class Entry {
    String name,mime;Uri uri;
    Entry(String n,String m,Uri u){name=n;mime=m;uri=u;}
  }
  private List<Entry> children(String parent){
    List<Entry> out=new ArrayList<>();
    Uri children=DocumentsContract.buildChildDocumentsUriUsingTree(tree,parent);
    String[] cols={DocumentsContract.Document.COLUMN_DOCUMENT_ID,DocumentsContract.Document.COLUMN_DISPLAY_NAME,DocumentsContract.Document.COLUMN_MIME_TYPE};
    try(Cursor c=getContentResolver().query(children,cols,null,null,null)){
      if(c!=null)while(c.moveToNext())out.add(new Entry(c.getString(1),c.getString(2),DocumentsContract.buildDocumentUriUsingTree(tree,c.getString(0))));
    }catch(Exception ignored){}
    return out;
  }
  private String firstHtml(){
    String fallback=null;
    for(Entry e:children(DocumentsContract.getTreeDocumentId(tree))){
      if(e.name==null)continue;
      if(e.name.equalsIgnoreCase("index.html")||e.name.equalsIgnoreCase("index.htm"))return e.name;
      String n=e.name.toLowerCase(Locale.ROOT);
      if(fallback==null&&(n.endsWith(".html")||n.endsWith(".htm")))fallback=e.name;
    }
    return fallback;
  }
  private Uri resolve(List<String> segments){
    if(segments.isEmpty()||segments.size()>32)return null;
    String parent=DocumentsContract.getTreeDocumentId(tree);
    for(int i=0;i<segments.size();i++){
      String part=segments.get(i);
      if(part.equals(".")||part.equals("..")||part.contains("/"))return null;
      Entry found=null;
      for(Entry e:children(parent))if(part.equals(e.name)){found=e;break;}
      if(found==null)return null;
      if(i==segments.size()-1)return found.uri;
      if(!DocumentsContract.Document.MIME_TYPE_DIR.equals(found.mime))return null;
      parent=DocumentsContract.getDocumentId(found.uri);
    }
    return null;
  }
  public void onBackPressed(){if(web.canGoBack())web.goBack();else super.onBackPressed();}
  protected void onDestroy(){if(web!=null){web.destroy();web=null;}super.onDestroy();}
}
