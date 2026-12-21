package si.evpark.app.car;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.car.app.CarContext;
import androidx.car.app.Screen;
import androidx.car.app.model.Action;
import androidx.car.app.model.MessageTemplate;
import androidx.car.app.model.Template;

/** A short message on the car screen: Plus is needed, or this route is outside our map. OK goes back. */
final class NavMessageScreen extends Screen {
    private final String text;
    @Nullable private final Action other;

    NavMessageScreen(@NonNull CarContext c, @NonNull String text, @Nullable Action other) {
        super(c);
        this.text = text;
        this.other = other;
    }

    @NonNull
    @Override
    public Template onGetTemplate() {
        MessageTemplate.Builder b = new MessageTemplate.Builder(text).setHeaderAction(Action.BACK);
        if (other != null) b.addAction(other);
        b.addAction(new Action.Builder().setTitle(CarText.t("OK")).setOnClickListener(() -> getScreenManager().pop()).build());
        return b.build();
    }
}
