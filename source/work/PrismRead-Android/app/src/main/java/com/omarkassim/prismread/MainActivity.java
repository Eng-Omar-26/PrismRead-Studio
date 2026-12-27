package com.omarkassim.prismread;
import android.app.*;
import android.content.*;
import android.database.Cursor;
import android.graphics.*;
import android.graphics.pdf.PdfDocument;
import android.net.Uri;
import android.os.Bundle;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.print.PrintManager;
import android.util.Base64;
import android.view.*;
import android.widget.FrameLayout;
import android.webkit.*;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader;
import com.tom_roush.pdfbox.pdmodel.PDDocument;
import com.tom_roush.pdfbox.pdmodel.encryption.AccessPermission;
import com.tom_roush.pdfbox.pdmodel.encryption.StandardProtectionPolicy;

public class MainActivity extends Activity {
  private WebView web;
  private FrameLayout root;
  private final Map<String,Uri> documents=new ConcurrentHashMap<>();
  private ValueCallback<Uri[]> chooser;
  private byte[] pendingSave;
  private File exportTemp,pendingExport;
  private FileOutputStream exportStream;
  private String exportName;
  private Uri cameraUri;
  private static final int PICK=10, SAVE=11, CHOOSER=12, CAMERA=13, HTML_FOLDER=14, SAVE_EXPORT=15;
  private boolean ready=false;
  private boolean presentationFullscreen=false;
  private int previousSystemUi;
  private Uri incoming;
  @Override public void onCreate(Bundle state){
    super.onCreate(state);
    PDFBoxResourceLoader.init(getApplicationContext());
    root=new FrameLayout(this);
    if(android.os.Build.VERSION.SDK_INT>=35) {
      root.setOnApplyWindowInsetsListener((v,insets)->{
        android.graphics.Insets i=insets.getInsets(android.view.WindowInsets.Type.systemBars()|android.view.WindowInsets.Type.displayCutout());
        v.setPadding(i.left,i.top,i.right,i.bottom);return insets;
      });
    }
    setContentView(root);
    web=new WebView(this);root.addView(web,new FrameLayout.LayoutParams(-1,-1));
    WebSettings s=web.getSettings();
    s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
    s.setSupportZoom(false);s.setBuiltInZoomControls(false);
    s.setAllowFileAccess(false);s.setAllowContentAccess(false);
    s.setJavaScriptCanOpenWindowsAutomatically(false);
    s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
    s.setMediaPlaybackRequiresUserGesture(true);
    web.addJavascriptInterface(new NativeBridge(),"PrismNative");
    web.setWebViewClient(new WebViewClient(){
      @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
        Uri u=r.getUrl();
        if("https".equals(u.getScheme()) && "prism.local".equals(u.getHost()))return false;
        if(r.hasGesture() && ("https".equals(u.getScheme())||"http".equals(u.getScheme()))) openExternal(u);
        return true;
      }
      @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
        Uri u=r.getUrl();
        if(!"https".equals(u.getScheme())||!"prism.local".equals(u.getHost()))return null;
        try {
          String p=u.getPath();
          if("/app/index.html".equals(p))return new WebResourceResponse("text/html","UTF-8",getAssets().open("index.html"));
          if(p!=null&&p.startsWith("/document/")){
            Uri source=documents.get(p.substring(10));
            if(source!=null){
              InputStream in=getContentResolver().openInputStream(source);
              if(in!=null)return new WebResourceResponse("application/octet-stream",null,200,"OK",Collections.singletonMap("Cache-Control","no-store"),in);
            }
          }
        } catch(Exception ignored){}
        return new WebResourceResponse("text/plain","UTF-8",404,"Not found",Collections.emptyMap(),new ByteArrayInputStream(new byte[0]));
      }
    });
    web.setWebChromeClient(new WebChromeClient(){
      @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> callback,FileChooserParams params){
        if(chooser!=null)chooser.onReceiveValue(null);chooser=callback;
        try{Intent i=params.createIntent();startActivityForResult(i,CHOOSER);}catch(Exception e){chooser.onReceiveValue(null);chooser=null;error(e);}return true;
      }
    });
    if(Intent.ACTION_VIEW.equals(getIntent().getAction()))incoming=getIntent().getData();
    web.loadUrl("https://prism.local/app/index.html");
  }
  private void openExternal(Uri u){try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception e){error(e);}}
  private void send(JSONObject m){
    runOnUiThread(()->{if(web!=null)web.evaluateJavascript("window.PrismMobile&&window.PrismMobile._receive("+m.toString().replace("\u2028","\\u2028").replace("\u2029","\\u2029")+")",null);});
  }
  private JSONObject obj(Object... pairs){JSONObject j=new JSONObject();try{for(int i=0;i<pairs.length;i+=2)j.put((String)pairs[i],pairs[i+1]);}catch(JSONException ignored){}return j;}
  private void error(Exception e){send(obj("type","error","message",e.getMessage()==null?"Operation failed":e.getMessage()));}
  private String name(Uri u){
    try(Cursor c=getContentResolver().query(u,new String[]{OpenableColumns.DISPLAY_NAME},null,null,null)){
      if(c!=null&&c.moveToFirst())return c.getString(0);
    }catch(Exception ignored){}
    return u.getLastPathSegment()==null?"Document":u.getLastPathSegment();
  }
  private void sendFiles(List<Uri> uris){sendFiles(uris,false);}
  private void sendFiles(List<Uri> uris,boolean scan){
    JSONArray files=new JSONArray();
    for(Uri u:uris){String id=UUID.randomUUID().toString();documents.put(id,u);files.put(obj("id",id,"name",name(u),"url","https://prism.local/document/"+id,"scan",scan));}
    send(obj("type","files","files",files));
  }
  private void pick(){
    Intent i=new Intent(Intent.ACTION_OPEN_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);i.setType("*/*");
    i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);
    try{startActivityForResult(i,PICK);}catch(Exception e){error(e);}
  }
  private void capture(){
    try{
      String file=UUID.randomUUID()+".jpg";
      cameraUri=Uri.parse("content://com.omarkassim.prismread.capture/"+file);
      Intent i=new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
      i.putExtra(MediaStore.EXTRA_OUTPUT,cameraUri);
      i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
      i.setClipData(ClipData.newRawUri("capture",cameraUri));
      startActivityForResult(i,CAMERA);
    }catch(Exception e){error(e);}
  }
  private void save(byte[] bytes,String name){
    runOnUiThread(()->{
      pendingSave=bytes;
      Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);
      String lower=name.toLowerCase(Locale.ROOT);
      i.setType(lower.endsWith(".pdf")?"application/pdf":lower.endsWith(".docx")?"application/vnd.openxmlformats-officedocument.wordprocessingml.document":lower.endsWith(".png")?"image/png":lower.endsWith(".jpg")?"image/jpeg":"application/octet-stream");
      i.putExtra(Intent.EXTRA_TITLE,name);
      try{startActivityForResult(i,SAVE);}catch(Exception e){pendingSave=null;error(e);}
    });
  }
  private String exportMime(String name){
    String n=name.toLowerCase(Locale.ROOT);
    if(n.endsWith(".pdf"))return "application/pdf";
    if(n.endsWith(".png"))return "image/png";
    if(n.endsWith(".jpg"))return "image/jpeg";
    if(n.endsWith(".ico"))return "image/vnd.microsoft.icon";
    if(n.endsWith(".html"))return "text/html";
    if(n.endsWith(".pptx"))return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
    return "application/octet-stream";
  }
  private synchronized void discardExport(){
    try{if(exportStream!=null)exportStream.close();}catch(IOException ignored){}
    exportStream=null;if(exportTemp!=null)exportTemp.delete();exportTemp=null;
  }
  private void security(JSONObject m){
    new Thread(()->{
      try{
        byte[] source=Base64.decode(m.getString("data"),Base64.DEFAULT);
        String password=m.getString("password"),mode=m.getString("mode");
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        try(PDDocument doc=PDDocument.load(new ByteArrayInputStream(source),mode.equals("unlock")?password:"")){
          if(mode.equals("lock")){
            AccessPermission access=new AccessPermission();
            StandardProtectionPolicy policy=new StandardProtectionPolicy(password,password,access);
            policy.setEncryptionKeyLength(256);doc.protect(policy);
          }else doc.setAllSecurityToBeRemoved(true);
          doc.save(out);
        }
        send(obj("type","securityResult","name",m.getString("name"),"data",Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP)));
      }catch(Exception e){error(e);}
    }).start();
  }
  private final class NativeBridge {
    @JavascriptInterface public synchronized boolean beginExport(String name){
      synchronized(MainActivity.this){
        if(pendingExport!=null)return false;
        discardExport();
        try{exportTemp=File.createTempFile("prism-export-",".tmp",getCacheDir());
          exportStream=new FileOutputStream(exportTemp);exportName=name;return true;
        }catch(IOException e){discardExport();error(e);return false;}
      }
    }
    @JavascriptInterface public synchronized boolean appendExport(String chunk){
      synchronized(MainActivity.this){
        if(exportStream==null)return false;
        try{exportStream.write(Base64.decode(chunk,Base64.DEFAULT));return true;}
        catch(Exception e){discardExport();error(e);return false;}
      }
    }
    @JavascriptInterface public synchronized boolean finishExport(){
      synchronized(MainActivity.this){
        if(exportStream==null||exportTemp==null||pendingExport!=null)return false;
        try{exportStream.close();exportStream=null;pendingExport=exportTemp;exportTemp=null;}
        catch(IOException e){discardExport();error(e);return false;}
        String name=exportName;
        runOnUiThread(()->{
          Intent i=new Intent(Intent.ACTION_CREATE_DOCUMENT);i.addCategory(Intent.CATEGORY_OPENABLE);
          i.setType(exportMime(name));i.putExtra(Intent.EXTRA_TITLE,name);
          try{startActivityForResult(i,SAVE_EXPORT);}catch(Exception e){
            synchronized(MainActivity.this){if(pendingExport!=null)pendingExport.delete();pendingExport=null;}error(e);
          }
        });return true;
      }
    }
    @JavascriptInterface public void abortExport(){discardExport();}
    @JavascriptInterface public void postMessage(String raw){
      try{
        JSONObject m=new JSONObject(raw);String type=m.optString("type");
        switch(type){
          case "ready":
            ready=true;
            send(obj("type","systemLanguage","language",Locale.getDefault().getLanguage()));
            if(incoming!=null){Uri u=incoming;incoming=null;sendFiles(Collections.singletonList(u));}
            break;
          case "pick":runOnUiThread(()->pick());break;
          case "scan":runOnUiThread(()->capture());break;
          case "htmlFolder":runOnUiThread(()->{
            try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE),HTML_FOLDER);}catch(Exception e){error(e);}
          });break;
          case "saveFile":save(Base64.decode(m.getString("data"),Base64.DEFAULT),m.getString("name"));break;
          case "pdfSecurity":security(m);break;
          case "wordToPdf":runOnUiThread(()->renderPdf(m.optString("html"),m.optString("name","Document")));break;
          case "printHtml":runOnUiThread(()->printHtml(m.optString("html"),m.optString("name","Document")));break;
          case "browseHtml":
            Uri u=documents.get(m.optString("id"));
            if(u!=null)runOnUiThread(()->startActivity(new Intent(MainActivity.this,HtmlActivity.class).putExtra("uri",u.toString())));
            break;
          case "external":runOnUiThread(()->openExternal(Uri.parse("https://www.linkedin.com/in/omar-kassim-7b6672442/")));break;
          case "website":runOnUiThread(()->openExternal(Uri.parse("https://bashdeveloper.amplify.app/")));break;
          case "presentationFullscreen": {
            boolean enabled=m.optBoolean("enabled");
            runOnUiThread(()->{
              View decor=getWindow().getDecorView();
              if(enabled&&!presentationFullscreen){
                previousSystemUi=decor.getSystemUiVisibility();presentationFullscreen=true;
                decor.setSystemUiVisibility(previousSystemUi|View.SYSTEM_UI_FLAG_FULLSCREEN|
                  View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
              }else if(!enabled&&presentationFullscreen){
                decor.setSystemUiVisibility(previousSystemUi);presentationFullscreen=false;
              }
            });break;
          }
          case "fullscreen":runOnUiThread(()->{
            Window w=getWindow();if((w.getAttributes().flags&WindowManager.LayoutParams.FLAG_FULLSCREEN)!=0)w.clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
            else w.addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
          });break;
        }
      }catch(Exception e){error(e);}
    }
  }
  private void printHtml(String html,String title){
    WebView p=new WebView(this);
    p.getSettings().setJavaScriptEnabled(false);
    p.getSettings().setBlockNetworkLoads(true);
    root.addView(p,0,new FrameLayout.LayoutParams(800,1100));
    p.setWebViewClient(new WebViewClient(){
      public void onPageFinished(WebView v,String url){
        PrintManager pm=(PrintManager)getSystemService(PRINT_SERVICE);
        pm.print(title,v.createPrintDocumentAdapter(title),null);
      }
    });
    p.loadDataWithBaseURL(null,"<html><body>"+html+"</body></html>","text/html","UTF-8",null);
  }
  private void renderPdf(String html,String title){
    WebView p=new WebView(this);p.getSettings().setJavaScriptEnabled(false);
    p.getSettings().setBlockNetworkLoads(true);
    root.addView(p,0,new FrameLayout.LayoutParams(800,1100));
    p.setWebViewClient(new WebViewClient(){
      public void onPageFinished(WebView v,String url){
        v.postDelayed(()->{
          PdfDocument pdf=new PdfDocument();
          try{
            int width=800;
            int height=Math.max(1,(int)(v.getContentHeight()*v.getScale()));
            if(height>100000)throw new IOException("Document too long");
            v.measure(View.MeasureSpec.makeMeasureSpec(width,View.MeasureSpec.EXACTLY),View.MeasureSpec.makeMeasureSpec(height,View.MeasureSpec.EXACTLY));
            v.layout(0,0,width,height);
            float scale=595f/width;int pageHeight=(int)(842/scale);
            for(int y=0,n=1;y<height;y+=pageHeight,n++){
              PdfDocument.Page page=pdf.startPage(new PdfDocument.PageInfo.Builder(595,842,n).create());
              Canvas c=page.getCanvas();c.scale(scale,scale);c.clipRect(0,0,width,pageHeight);c.translate(0,-y);v.draw(c);pdf.finishPage(page);
            }
            ByteArrayOutputStream out=new ByteArrayOutputStream();pdf.writeTo(out);
            save(out.toByteArray(),title.replaceAll("\\.[^.]+$","")+".pdf");
          }catch(Exception e){error(e);}finally{pdf.close();root.removeView(v);v.destroy();}
        },400);
      }
    });
    p.loadDataWithBaseURL(null,"<html><head><meta name='viewport' content='width=800'><style>body{margin:24px;font-family:sans-serif;overflow-wrap:anywhere}img,table{max-width:100%}</style></head><body>"+html+"</body></html>","text/html","UTF-8",null);
  }
  @Override protected void onActivityResult(int request,int result,Intent data){
    super.onActivityResult(request,result,data);
    if(request==SAVE_EXPORT){
      final File file;
      synchronized(this){file=pendingExport;pendingExport=null;}
      if(file==null)return;
      if(result!=RESULT_OK||data==null||data.getData()==null){file.delete();return;}
      Uri target=data.getData();
      new Thread(()->{
        try(InputStream in=new FileInputStream(file);OutputStream out=getContentResolver().openOutputStream(target)){
          if(out==null)throw new IOException("Unable to open destination");
          byte[] buffer=new byte[65536];int n;while((n=in.read(buffer))!=-1)out.write(buffer,0,n);
          send(obj("type","saved","name",name(target)));
        }catch(Exception e){error(e);}finally{file.delete();}
      }).start();return;
    }
    if(request==CHOOSER){
      if(chooser!=null){chooser.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,data));chooser=null;}return;
    }
    if(request==SAVE){
      if(result==RESULT_OK&&data!=null&&data.getData()!=null&&pendingSave!=null){
        try(OutputStream out=getContentResolver().openOutputStream(data.getData())){out.write(pendingSave);send(obj("type","saved","name",name(data.getData())));}
        catch(Exception e){error(e);}
      }pendingSave=null;return;
    }
    if(request==CAMERA&&result==RESULT_OK&&cameraUri!=null){sendFiles(Collections.singletonList(cameraUri),true);return;}
    if(request==HTML_FOLDER&&result==RESULT_OK&&data!=null&&data.getData()!=null){
      startActivity(new Intent(this,HtmlActivity.class).putExtra("tree",data.getData().toString()));return;
    }
    if(request==PICK&&result==RESULT_OK&&data!=null){
      List<Uri> list=new ArrayList<>();
      if(data.getClipData()!=null)for(int i=0;i<data.getClipData().getItemCount();i++)list.add(data.getClipData().getItemAt(i).getUri());
      else if(data.getData()!=null)list.add(data.getData());
      if(!list.isEmpty())sendFiles(list);
    }
  }
  @Override public void onBackPressed(){
    web.evaluateJavascript("Boolean(window.PrismBack&&window.PrismBack())",v->{if(!"true".equals(v))super.onBackPressed();});
  }
  @Override protected void onDestroy(){if(web!=null){root.removeView(web);web.destroy();web=null;}super.onDestroy();}
}
