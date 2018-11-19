import React, { Component } from 'react';
import Home from './containers/Home';
import Blog from './containers/Blog';
import { BrowserRouter, Route, Switch } from 'react-router-dom';

class App extends Component {
  render() {
    return (
      <BrowserRouter>
        <Switch>
          <Route exact path="/" component={Home} />
          <Route exact path="/blog" component={Blog} />
        </Switch>
      </BrowserRouter>
    );
  }
}

export default App;
